import type { PoolClient } from 'pg';

import { db } from '../../../db/pool.js';
import {
  RECURRING_TRANSACTION_LIST_LIMIT_DEFAULT,
  RECURRING_TRANSACTION_LIST_OFFSET_DEFAULT,
} from '../recurring-transaction.constants.js';

import type {
  DueRecurringTransactionRow,
  ListRecurringTransactionExecutionsQuery,
  RecurringTransactionExecutionForUpdateRow,
  RecurringTransactionExecutionHistoryRow,
  RecurringTransactionExecutionsListResult,
} from './recurring-transaction-execution.types.js';

// =======================================================
// QUERIES
// =======================================================

const RECURRING_TRANSACTION_EXECUTION_QUERIES = {
  // Claim one due recurrence.
  // SKIP LOCKED allows multiple workers to run concurrently
  // without claiming the same recurrence.
  lockNextDue: `
    SELECT
      rt.id::text AS id,
      rt.household_id::text AS household_id,

      rt.transaction_type,
      rt.description,
      rt.amount::text AS amount,
      rt.currency_code,

      rt.account_id::text AS account_id,
      rt.category_id::text AS category_id,

      rt.frequency,
      rt.interval_value,

      rt.start_date::text AS start_date,
      rt.end_date::text AS end_date,
      rt.next_occurrence::text AS next_occurrence,

      (
        rt.next_occurrence::timestamp
        AT TIME ZONE h.time_zone
      ) AS scheduled_at,

      rt.created_by::text AS created_by,

      h.base_currency_code,
      h.time_zone

    FROM recurring_transactions rt

    JOIN households h
      ON h.id = rt.household_id

    JOIN accounts a
      ON a.id = rt.account_id
      AND a.household_id = rt.household_id

    WHERE rt.is_active = TRUE
      AND a.is_active = TRUE
      AND rt.household_id = $1

      -- Only occurrences due according to household-local date.
      AND rt.next_occurrence <= (
        CURRENT_TIMESTAMP AT TIME ZONE h.time_zone
      )::date

      -- Do not execute beyond the configured end date.
      AND (
        rt.end_date IS NULL
        OR rt.next_occurrence <= rt.end_date
      )

      -- A successful occurrence is never executed again.
      -- Failed occurrences are eligible only when their
      -- retry timestamp has arrived.
      AND NOT EXISTS (
        SELECT 1
        FROM recurring_transaction_executions e

        WHERE e.recurring_transaction_id = rt.id
          AND e.scheduled_date = rt.next_occurrence

          AND (
            e.status = 'succeeded'
            OR e.next_retry_at > CURRENT_TIMESTAMP
          )
      )

    ORDER BY
      rt.next_occurrence ASC,
      rt.created_at ASC,
      rt.id ASC

    LIMIT 1

    FOR UPDATE OF rt SKIP LOCKED
  `,

  getExecutionForUpdate: `
    SELECT
      id::text AS id,

      recurring_transaction_id::text AS recurring_transaction_id,
      scheduled_date::text AS scheduled_date,

      status,

      transaction_id::text AS transaction_id,

      attempt_count,
      last_attempt_at,
      next_retry_at,

      executed_at,

      error_code,
      error_message,

      created_at,
      updated_at

    FROM recurring_transaction_executions

    WHERE recurring_transaction_id = $1
      AND scheduled_date = $2::date

    FOR UPDATE
  `,

  markSucceeded: `
    INSERT INTO recurring_transaction_executions (
      recurring_transaction_id,
      scheduled_date,
      status,
      transaction_id,
      attempt_count,
      last_attempt_at,
      next_retry_at,
      executed_at,
      error_code,
      error_message
    )
    VALUES (
      $1,
      $2::date,
      'succeeded',
      $3,
      1,
      CURRENT_TIMESTAMP,
      NULL,
      CURRENT_TIMESTAMP,
      NULL,
      NULL
    )

    ON CONFLICT (
      recurring_transaction_id,
      scheduled_date
    )
    DO UPDATE SET
      status = 'succeeded',
      transaction_id = EXCLUDED.transaction_id,

      attempt_count =
        recurring_transaction_executions.attempt_count + 1,

      last_attempt_at = CURRENT_TIMESTAMP,
      next_retry_at = NULL,

      executed_at = CURRENT_TIMESTAMP,

      error_code = NULL,
      error_message = NULL

    RETURNING id::text AS id
  `,

  markFailed: `
    INSERT INTO recurring_transaction_executions (
      recurring_transaction_id,
      scheduled_date,
      status,
      transaction_id,
      attempt_count,
      last_attempt_at,
      next_retry_at,
      executed_at,
      error_code,
      error_message
    )
    VALUES (
      $1,
      $2::date,
      'failed',
      NULL,
      1,
      CURRENT_TIMESTAMP,
      $3,
      NULL,
      $4,
      $5
    )

    ON CONFLICT (
      recurring_transaction_id,
      scheduled_date
    )
    DO UPDATE SET
      status = 'failed',
      transaction_id = NULL,

      attempt_count =
        recurring_transaction_executions.attempt_count + 1,

      last_attempt_at = CURRENT_TIMESTAMP,
      next_retry_at = EXCLUDED.next_retry_at,

      executed_at = NULL,

      error_code = EXCLUDED.error_code,
      error_message = EXCLUDED.error_message

    RETURNING id::text AS id
  `,

  advanceNextOccurrence: `
    UPDATE recurring_transactions

    SET
      next_occurrence = $4::date,

      is_active = CASE
        WHEN end_date IS NOT NULL
         AND $4::date > end_date
        THEN FALSE
        ELSE is_active
      END

    WHERE household_id = $1
      AND id = $2
      AND next_occurrence = $3::date

    RETURNING
      id::text AS id,
      next_occurrence::text AS next_occurrence,
      is_active
  `,
} as const;

// =======================================================
// CLAIM DUE RECURRENCE
// =======================================================

export async function lockNextDueRecurringTransaction(
  client: PoolClient,
  householdId: string,
): Promise<DueRecurringTransactionRow | undefined> {
  const result = await client.query<DueRecurringTransactionRow>(
    RECURRING_TRANSACTION_EXECUTION_QUERIES.lockNextDue,
    [householdId],
  );

  return result.rows[0];
}

// =======================================================
// EXECUTION HISTORY
// =======================================================

export async function getRecurringTransactionExecutionForUpdate(
  client: PoolClient,
  recurringTransactionId: string,
  scheduledDate: string,
): Promise<RecurringTransactionExecutionForUpdateRow | undefined> {
  const result = await client.query<RecurringTransactionExecutionForUpdateRow>(
    RECURRING_TRANSACTION_EXECUTION_QUERIES.getExecutionForUpdate,
    [recurringTransactionId, scheduledDate],
  );

  return result.rows[0];
}

export async function markRecurringTransactionExecutionSucceeded(
  client: PoolClient,
  recurringTransactionId: string,
  scheduledDate: string,
  transactionId: string,
): Promise<string | undefined> {
  const result = await client.query<{ id: string }>(
    RECURRING_TRANSACTION_EXECUTION_QUERIES.markSucceeded,
    [recurringTransactionId, scheduledDate, transactionId],
  );

  return result.rows[0]?.id;
}

export async function markRecurringTransactionExecutionFailed(
  client: PoolClient,
  values: {
    recurringTransactionId: string;
    scheduledDate: string;
    nextRetryAt: Date;
    errorCode: string;
    errorMessage: string;
  },
): Promise<string | undefined> {
  const result = await client.query<{ id: string }>(
    RECURRING_TRANSACTION_EXECUTION_QUERIES.markFailed,
    [
      values.recurringTransactionId,
      values.scheduledDate,
      values.nextRetryAt,
      values.errorCode,
      values.errorMessage,
    ],
  );

  return result.rows[0]?.id;
}

// =======================================================
// ADVANCE SCHEDULE
// =======================================================

export async function advanceRecurringTransactionOccurrence(
  client: PoolClient,
  householdId: string,
  recurringTransactionId: string,
  currentOccurrence: string,
  nextOccurrence: string,
): Promise<boolean> {
  const result = await client.query<{ id: string }>(
    RECURRING_TRANSACTION_EXECUTION_QUERIES.advanceNextOccurrence,
    [householdId, recurringTransactionId, currentOccurrence, nextOccurrence],
  );

  return result.rows.length > 0;
}

const EXECUTION_HISTORY_SELECT = `
  SELECT
    rte.id::text AS id,
    rte.recurring_transaction_id::text AS "recurringTransactionId",
    rte.scheduled_date::text AS "scheduledDate",
    rte.status,
    rte.transaction_id::text AS "transactionId",
    rte.attempt_count AS "attemptCount",
    rte.last_attempt_at AS "lastAttemptAt",
    rte.next_retry_at AS "nextRetryAt",
    rte.executed_at AS "executedAt",
    rte.error_code AS "errorCode",
    rte.error_message AS "errorMessage",
    rte.created_at AS "createdAt",
    rte.updated_at AS "updatedAt",
    rt.description AS "recurringTransactionDescription",
    rt.transaction_type AS "transactionType",
    rt.amount::text AS amount,
    rt.currency_code AS "currencyCode"
  FROM recurring_transaction_executions rte
  JOIN recurring_transactions rt
    ON rt.id = rte.recurring_transaction_id
  WHERE rt.household_id = $1
`;

const EXECUTION_HISTORY_FILTERS = `
  AND (
    $2::uuid IS NULL
    OR rte.recurring_transaction_id = $2
  )
  AND (
    $3::varchar IS NULL
    OR rte.status = $3
  )
  AND (
    $4::date IS NULL
    OR rte.scheduled_date >= $4
  )
  AND (
    $5::date IS NULL
    OR rte.scheduled_date <= $5
  )
`;

export async function listRecurringTransactionExecutions(
  householdId: string,
  filters: ListRecurringTransactionExecutionsQuery,
): Promise<RecurringTransactionExecutionsListResult> {
  const limit = filters.limit ?? RECURRING_TRANSACTION_LIST_LIMIT_DEFAULT;
  const offset = filters.offset ?? RECURRING_TRANSACTION_LIST_OFFSET_DEFAULT;

  const filterValues = [
    householdId,
    filters.recurringTransactionId ?? null,
    filters.status ?? null,
    filters.scheduledDateFrom ?? null,
    filters.scheduledDateTo ?? null,
  ];

  const [dataResult, countResult] = await Promise.all([
    db.query<RecurringTransactionExecutionHistoryRow>(
      `
        ${EXECUTION_HISTORY_SELECT}
        ${EXECUTION_HISTORY_FILTERS}
        ORDER BY
          rte.scheduled_date DESC,
          rte.last_attempt_at DESC,
          rte.id DESC
        LIMIT $6
        OFFSET $7
      `,
      [...filterValues, limit, offset],
    ),
    db.query<{ total: number }>(
      `
        SELECT COUNT(*)::int AS total
        FROM recurring_transaction_executions rte
        JOIN recurring_transactions rt
          ON rt.id = rte.recurring_transaction_id
        WHERE rt.household_id = $1
        ${EXECUTION_HISTORY_FILTERS}
      `,
      filterValues,
    ),
  ]);

  return {
    data: dataResult.rows,
    pagination: {
      limit,
      offset,
      total: countResult.rows[0]?.total ?? 0,
    },
  };
}

export async function getRecurringTransactionExecutionById(
  householdId: string,
  executionId: string,
): Promise<RecurringTransactionExecutionHistoryRow | null> {
  const result = await db.query<RecurringTransactionExecutionHistoryRow>(
    `
      ${EXECUTION_HISTORY_SELECT}
        AND rte.id = $2
    `,
    [householdId, executionId],
  );

  return result.rows[0] ?? null;
}
