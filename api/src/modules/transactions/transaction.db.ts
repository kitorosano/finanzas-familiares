import type { PoolClient } from 'pg';

import { db } from '../../db/pool.js';

import type { HouseholdBaseCurrencyRow } from '../../types/household.js';
import type { CurrencyCode } from '../../types/money.js';

import type {
  CreatedPurchaseRow,
  CreditCardPurchaseForUpdateRow,
  DeletedInstallmentRow,
  InsertTransactionIdempotencyParams,
  InsertTransactionParams,
  ListTransactionsQuery,
  TransactionForUpdateRow,
  TransactionIdempotencyRow,
  TransactionQueryRow,
  TransactionRow,
  TransactionsListResult,
  TransactionStatus,
  UpdatedCreditCardPurchaseRow,
} from './transaction.types.js';

const TRANSACTION_SELECT = `
  SELECT
    t.id::text AS id,
    t.transaction_type AS "transactionType",
    t.status,

    t.occurred_at AS "occurredAt",
    t.voided_at AS "voidedAt",
    t.description,

    t.amount::text AS amount,
    t.currency_code AS "currencyCode",
    t.exchange_rate_to_base::text AS "exchangeRateToBase",
    t.amount_base::text AS "amountBase",

    t.account_id::text AS "accountId",
    a.name AS "accountName",
    a.account_type AS "accountType",

    t.category_id::text AS "categoryId",
    c.name AS "categoryName",
    c.category_type AS "categoryType",

    t.transfer_account_id::text AS "transferAccountId",
    ta.name AS "transferAccountName",
    t.transfer_amount::text AS "transferAmount",
    t.transfer_currency_code AS "transferCurrencyCode",
    t.transfer_exchange_rate_to_base::text AS "transferExchangeRateToBase",
    t.transfer_amount_base::text AS "transferAmountBase",

    ccp.id::text AS "creditCardPurchaseId",
    ccp.installments_count AS "installmentsCount",
    ccp.first_due_date::text AS "firstDueDate",

    t.notes,

    COALESCE(
      (
        SELECT json_agg(
          json_build_object(
            'id', tg.id::text,
            'name', tg.name,
            'color', tg.color
          )
          ORDER BY lower(tg.name), tg.id
        )
        FROM transaction_tags tt
        JOIN tags tg
          ON tg.id = tt.tag_id
        WHERE tt.transaction_id = t.id
      ),
      '[]'::json
    ) AS tags,

    t.created_by::text AS "createdBy",
    t.updated_by::text AS "updatedBy",

    t.created_at AS "createdAt",
    t.updated_at AS "updatedAt"

  FROM transactions t

  JOIN households h
    ON h.id = t.household_id

  JOIN accounts a
    ON a.id = t.account_id
   AND a.household_id = t.household_id

  LEFT JOIN categories c
    ON c.id = t.category_id
   AND (
     c.household_id = t.household_id
     OR c.household_id IS NULL
   )

  LEFT JOIN accounts ta
    ON ta.id = t.transfer_account_id
   AND ta.household_id = t.household_id

  LEFT JOIN credit_card_purchases ccp
    ON ccp.transaction_id = t.id
   AND ccp.household_id = t.household_id

  WHERE t.household_id = $1
`;

const TRANSACTION_FILTERS = `
  AND (
    $2::uuid IS NULL
    OR t.account_id = $2
    OR t.transfer_account_id = $2
  )

  AND (
    $3::uuid IS NULL
    OR t.category_id = $3
  )

  AND (
    $4::varchar IS NULL
    OR t.transaction_type = $4
  )

  AND (
    $5::varchar IS NULL
    OR t.status = $5
  )

  AND (
    $6::date IS NULL
    OR t.occurred_at >= (
      $6::date::timestamp AT TIME ZONE h.time_zone
    )
  )

  AND (
    $7::date IS NULL
    OR t.occurred_at < (
      ($7::date + 1)::timestamp AT TIME ZONE h.time_zone
    )
  )

  AND (
    $8::text IS NULL
    OR t.description ILIKE '%' || $8 || '%'
    OR t.notes ILIKE '%' || $8 || '%'
    OR c.name ILIKE '%' || $8 || '%'
    OR a.name ILIKE '%' || $8 || '%'
    OR ta.name ILIKE '%' || $8 || '%'
    OR EXISTS (
      SELECT 1
      FROM transaction_tags tt
      JOIN tags tg
        ON tg.id = tt.tag_id
      WHERE tt.transaction_id = t.id
        AND tg.name ILIKE '%' || $8 || '%'
    )
  )

  AND (
    $9::uuid IS NULL
    OR EXISTS (
      SELECT 1
      FROM transaction_tags tt
      WHERE tt.transaction_id = t.id
        AND tt.tag_id = $9
    )
  )
`;

const TRANSACTION_QUERIES = {
  getHouseholdBaseCurrency: `
    SELECT base_currency_code
    FROM households
    WHERE id = $1
    FOR SHARE
  `,

  insert: `
    INSERT INTO transactions (
      household_id,
      transaction_type,
      status,
      occurred_at,
      description,
      amount,
      currency_code,
      exchange_rate_to_base,
      amount_base,
      account_id,
      category_id,
      transfer_account_id,
      transfer_amount,
      transfer_currency_code,
      transfer_exchange_rate_to_base,
      transfer_amount_base,
      notes,
      created_by,
      updated_by
    )
    VALUES (
      $1,
      $2,
      $3,
      COALESCE($4::timestamptz, NOW()),
      $5,
      $6,
      $7,
      $8,
      ROUND(
        ROUND($6::numeric, 6) * ROUND($8::numeric, 10),
        6
      ),
      $9,
      $10,
      $11,
      $12,
      $13,
      $14,
      CASE
        WHEN $12::numeric IS NULL THEN NULL
        ELSE ROUND(
               ROUND($12::numeric, 6) * ROUND($14::numeric, 10),
               6
             )
      END,
      $15,
      $16,
      $16
    )
    RETURNING
      id::text AS id,
      transaction_type,
      status,
      occurred_at,
      description,
      amount::text AS amount,
      currency_code,
      exchange_rate_to_base::text AS exchange_rate_to_base,
      amount_base::text AS amount_base,
      account_id::text AS account_id,
      category_id::text AS category_id,
      transfer_account_id::text AS transfer_account_id,
      transfer_amount::text AS transfer_amount,
      transfer_currency_code,
      transfer_exchange_rate_to_base::text AS transfer_exchange_rate_to_base,
      transfer_amount_base::text AS transfer_amount_base,
      notes,
      created_by::text AS created_by,
      created_at
  `,

  createCreditCardPurchase: `
    SELECT public.create_credit_card_purchase_auto(
      $1::uuid,
      $2::smallint,
      $3::uuid
    ) AS purchase_id
  `,

  updateCreditCardPurchase: `
    SELECT
      purchase_id::text AS purchase_id,
      old_installments_count,
      new_installments_count,
      old_first_due_date::text AS old_first_due_date,
      new_first_due_date::text AS new_first_due_date,
      removed_installments_count,
      affected_statement_ids::text[] AS affected_statement_ids,
      deleted_empty_statement_ids::text[] AS deleted_empty_statement_ids
    FROM public.update_credit_card_purchase_auto(
      $1::uuid,
      $2::smallint,
      $3::uuid
    )
  `,

  list: `
    ${TRANSACTION_SELECT}
    ${TRANSACTION_FILTERS}

    ORDER BY
      (t.occurred_at AT TIME ZONE h.time_zone)::date DESC,
      t.created_at DESC,
      t.id DESC

    LIMIT $10
    OFFSET $11
  `,

  count: `
    SELECT COUNT(*)::integer AS total

    FROM transactions t

    JOIN households h
      ON h.id = t.household_id

    JOIN accounts a
      ON a.id = t.account_id
     AND a.household_id = t.household_id

    LEFT JOIN categories c
      ON c.id = t.category_id
     AND (
       c.household_id = t.household_id
       OR c.household_id IS NULL
     )

    LEFT JOIN accounts ta
      ON ta.id = t.transfer_account_id
     AND ta.household_id = t.household_id

    WHERE t.household_id = $1
    ${TRANSACTION_FILTERS}
  `,

  getById: `
    ${TRANSACTION_SELECT}
      AND t.id = $2

    LIMIT 1
  `,

  getForUpdate: `
    SELECT
      t.id::text AS id,
      t.transaction_type,
      t.status,
      t.occurred_at,
      t.voided_at,
      t.description,

      t.amount::text AS amount,
      t.currency_code,
      t.exchange_rate_to_base::text AS exchange_rate_to_base,
      t.amount_base::text AS amount_base,

      t.account_id::text AS account_id,
      t.category_id::text AS category_id,

      t.transfer_account_id::text AS transfer_account_id,
      t.transfer_amount::text AS transfer_amount,
      t.transfer_currency_code,
      t.transfer_exchange_rate_to_base::text AS transfer_exchange_rate_to_base,
      t.transfer_amount_base::text AS transfer_amount_base,

      t.notes,

      a.account_type,
      ta.account_type AS transfer_account_type,

      EXISTS (
        SELECT 1
        FROM credit_card_purchases cp
        WHERE cp.transaction_id = t.id
          AND cp.household_id = t.household_id
      ) AS has_credit_card_purchase,

      EXISTS (
        SELECT 1
        FROM credit_card_statement_payments p
        WHERE p.transaction_id = t.id
          AND p.household_id = t.household_id
      ) AS has_card_payment_allocations,
       
      EXISTS (
        SELECT 1
        FROM savings_goal_contributions sgc
        WHERE sgc.transaction_id = t.id
      ) AS has_savings_goal_contribution

    FROM transactions t

    JOIN accounts a
      ON a.id = t.account_id
     AND a.household_id = t.household_id

    LEFT JOIN accounts ta
      ON ta.id = t.transfer_account_id
     AND ta.household_id = t.household_id

    WHERE t.household_id = $1
      AND t.id = $2

    FOR UPDATE OF t
  `,

  update: `
    UPDATE transactions
    SET
      occurred_at = $3::timestamptz,
      description = $4,

      amount = $5::numeric,
      currency_code = $6::char(3),
      exchange_rate_to_base = $7::numeric,

      amount_base = ROUND(
        ROUND($5::numeric, 6) * ROUND($7::numeric, 10),
        6
      ),

      account_id = $8::uuid,
      category_id = $9::uuid,
      status = $10,

      transfer_account_id = $11::uuid,
      transfer_amount = $12::numeric,
      transfer_currency_code = $13::char(3),
      transfer_exchange_rate_to_base = $14::numeric,

      transfer_amount_base = CASE
        WHEN $12::numeric IS NULL THEN NULL
        ELSE ROUND(
          ROUND($12::numeric, 6) * ROUND($14::numeric, 10),
          6
        )
      END,

      notes = $15,
      updated_by = $16

    WHERE household_id = $1
      AND id = $2

    RETURNING id::text AS id
  `,

  updateMetadata: `
    UPDATE transactions
    SET
      category_id = $3::uuid,
      description = $4,
      notes = $5,
      updated_by = $6

    WHERE household_id = $1
      AND id = $2

    RETURNING id::text AS id
  `,

  void: `
    UPDATE transactions
    SET
      status = 'void',
      voided_at = NOW(),
      updated_by = $3

    WHERE household_id = $1
      AND id = $2
      AND status IN ('pending', 'posted')

    RETURNING
      id::text AS id,
      voided_at
  `,

  getCreditCardPurchaseForUpdate: `
    SELECT
      id::text AS id,
      installments_count,
      first_due_date::text AS first_due_date

    FROM credit_card_purchases

    WHERE household_id = $1
      AND transaction_id = $2

    FOR UPDATE
  `,

  lockCreditCardStatementsForPurchase: `
    SELECT s.id::text AS id

    FROM credit_card_statements s

    WHERE s.household_id = $1
      AND s.id IN (
        SELECT i.statement_id
        FROM credit_card_installments i
        WHERE i.household_id = $1
          AND i.purchase_id = $2
          AND i.statement_id IS NOT NULL
      )

    ORDER BY s.id

    FOR UPDATE OF s
  `,

  hasCreditCardStatementPayments: `
    SELECT (COALESCE(SUM(p.amount), 0) > 0) AS has_payments

    FROM credit_card_statement_payments p

    WHERE p.household_id = $1
      AND p.statement_id = ANY($2::uuid[])
  `,

  deleteCreditCardInstallmentsByPurchase: `
    DELETE FROM credit_card_installments

    WHERE household_id = $1
      AND purchase_id = $2

    RETURNING
      id::text AS id,
      statement_id::text AS statement_id
  `,

  deleteEmptyCreditCardStatements: `
    DELETE FROM credit_card_statements

    WHERE household_id = $1
      AND id = ANY($2::uuid[])
      AND NOT EXISTS (
        SELECT 1
        FROM credit_card_installments
        WHERE statement_id = credit_card_statements.id
      )
      AND NOT EXISTS (
        SELECT 1
        FROM credit_card_statement_payments
        WHERE statement_id = credit_card_statements.id
      )

    RETURNING id::text AS id
  `,

  clearCreditCardIncomeAllocations: `
    DELETE FROM credit_card_statement_payments

    WHERE household_id = $1
      AND transaction_id = $2

    RETURNING statement_id::text AS statement_id
  `,

  syncCreditCardIncomeCredit: `
    SELECT public.sync_credit_card_income_credit($1::uuid)::text AS applied_amount
  `,

  listStatementsOrderedByIds: `
    SELECT id::text AS id

    FROM credit_card_statements

    WHERE household_id = $1
      AND id = ANY($2::uuid[])

    ORDER BY due_date, closing_date, id
  `,

  applyCreditCardAdvancesToStatement: `
    SELECT public.apply_credit_card_advances_to_statement($1::uuid)
  `,

  acquireIdempotencyLock: `
    SELECT pg_advisory_xact_lock(
      hashtextextended($1::text || ':' || $2::text, 0)
    )
  `,

  findIdempotencyKey: `
    SELECT
      request_hash,
      transaction_id::text AS transaction_id,
      credit_card_purchase_id::text AS credit_card_purchase_id

    FROM transaction_idempotency_keys

    WHERE household_id = $1
      AND idempotency_key = $2

    LIMIT 1
  `,

  insertIdempotencyKey: `
    INSERT INTO transaction_idempotency_keys (
      household_id,
      idempotency_key,
      request_hash,
      transaction_id,
      credit_card_purchase_id,
      created_by
    )
    VALUES (
      $1::uuid,
      $2,
      $3,
      $4::uuid,
      $5::uuid,
      $6::uuid
    )
  `,

  getRowById: `
    SELECT
      id::text AS id,
      transaction_type,
      status,
      occurred_at,
      description,
      amount::text AS amount,
      currency_code,
      exchange_rate_to_base::text AS exchange_rate_to_base,
      amount_base::text AS amount_base,
      account_id::text AS account_id,
      category_id::text AS category_id,
      transfer_account_id::text AS transfer_account_id,
      transfer_amount::text AS transfer_amount,
      transfer_currency_code,
      transfer_exchange_rate_to_base::text AS transfer_exchange_rate_to_base,
      transfer_amount_base::text AS transfer_amount_base,
      notes,
      created_by::text AS created_by,
      created_at

    FROM transactions

    WHERE household_id = $1
      AND id = $2

    LIMIT 1
  `,
} as const;

export async function getHouseholdBaseCurrency(
  client: PoolClient,
  householdId: string,
): Promise<HouseholdBaseCurrencyRow | undefined> {
  const result = await client.query<HouseholdBaseCurrencyRow>(
    TRANSACTION_QUERIES.getHouseholdBaseCurrency,
    [householdId],
  );

  return result.rows[0];
}

export async function insertTransaction(
  client: PoolClient,
  values: InsertTransactionParams,
): Promise<TransactionRow | undefined> {
  const result = await client.query<TransactionRow>(
    TRANSACTION_QUERIES.insert,
    [
      values.householdId,
      values.transactionType,
      values.status,
      values.occurredAt,
      values.description,
      values.amount,
      values.currencyCode,
      values.exchangeRateToBase,
      values.accountId,
      values.categoryId,
      values.transferAccountId,
      values.transferAmount,
      values.transferCurrencyCode,
      values.transferExchangeRateToBase,
      values.notes,
      values.userId,
    ],
  );

  return result.rows[0];
}

export async function createCreditCardPurchase(
  client: PoolClient,
  transactionId: string,
  installmentsCount: number,
  userId: string,
): Promise<string | undefined> {
  const result = await client.query<CreatedPurchaseRow>(
    TRANSACTION_QUERIES.createCreditCardPurchase,
    [transactionId, installmentsCount, userId],
  );

  return result.rows[0]?.purchase_id;
}

export async function updateCreditCardPurchase(
  client: PoolClient,
  transactionId: string,
  installmentsCount: number,
  userId: string,
): Promise<UpdatedCreditCardPurchaseRow | undefined> {
  const result = await client.query<UpdatedCreditCardPurchaseRow>(
    TRANSACTION_QUERIES.updateCreditCardPurchase,
    [transactionId, installmentsCount, userId],
  );

  return result.rows[0];
}

export async function listTransactions(
  householdId: string,
  filters: ListTransactionsQuery,
): Promise<TransactionsListResult> {
  const queryValues = [
    householdId,
    filters.accountId ?? null,
    filters.categoryId ?? null,
    filters.transactionType ?? null,
    filters.status ?? null,
    filters.occurredFrom ?? null,
    filters.occurredTo ?? null,
    filters.search?.trim() || null,
    filters.tagId ?? null,
  ];

  const limit = filters.limit ?? 50;
  const offset = filters.offset ?? 0;

  const [countResult, transactionsResult] = await Promise.all([
    db.query<{ total: number }>(TRANSACTION_QUERIES.count, queryValues),

    db.query<TransactionQueryRow>(TRANSACTION_QUERIES.list, [
      ...queryValues,
      limit,
      offset,
    ]),
  ]);

  return {
    data: transactionsResult.rows,
    pagination: {
      limit,
      offset,
      total: countResult.rows[0]?.total ?? 0,
    },
  };
}

export async function getTransactionById(
  householdId: string,
  transactionId: string,
): Promise<TransactionQueryRow | undefined> {
  const result = await db.query<TransactionQueryRow>(
    TRANSACTION_QUERIES.getById,
    [householdId, transactionId],
  );

  return result.rows[0];
}

export async function getTransactionForUpdate(
  client: PoolClient,
  householdId: string,
  transactionId: string,
): Promise<TransactionForUpdateRow | undefined> {
  const result = await client.query<TransactionForUpdateRow>(
    TRANSACTION_QUERIES.getForUpdate,
    [householdId, transactionId],
  );

  return result.rows[0];
}

export interface UpdateTransactionParams {
  occurredAt: string;
  description: string | null;

  amount: number;
  currencyCode: CurrencyCode;
  exchangeRateToBase: number;

  accountId: string;
  categoryId: string | null;
  status: TransactionStatus;

  transferAccountId: string | null;
  transferAmount: number | null;
  transferCurrencyCode: CurrencyCode | null;
  transferExchangeRateToBase: number | null;

  notes: string | null;
  userId: string;
}

export async function updateTransaction(
  client: PoolClient,
  householdId: string,
  transactionId: string,
  values: UpdateTransactionParams,
): Promise<boolean> {
  const result = await client.query<{ id: string }>(
    TRANSACTION_QUERIES.update,
    [
      householdId,
      transactionId,
      values.occurredAt,
      values.description,
      values.amount,
      values.currencyCode,
      values.exchangeRateToBase,
      values.accountId,
      values.categoryId,
      values.status,
      values.transferAccountId,
      values.transferAmount,
      values.transferCurrencyCode,
      values.transferExchangeRateToBase,
      values.notes,
      values.userId,
    ],
  );

  return result.rows.length > 0;
}

export interface UpdateTransactionMetadataParams {
  categoryId: string | null;
  description: string | null;
  notes: string | null;
  userId: string;
}

export async function updateTransactionMetadata(
  client: PoolClient,
  householdId: string,
  transactionId: string,
  values: UpdateTransactionMetadataParams,
): Promise<boolean> {
  const result = await client.query<{ id: string }>(
    TRANSACTION_QUERIES.updateMetadata,
    [
      householdId,
      transactionId,
      values.categoryId,
      values.description,
      values.notes,
      values.userId,
    ],
  );

  return result.rows.length > 0;
}

export async function getTransactionByIdWithClient(
  client: PoolClient,
  householdId: string,
  transactionId: string,
): Promise<TransactionQueryRow | undefined> {
  const result = await client.query<TransactionQueryRow>(
    TRANSACTION_QUERIES.getById,
    [householdId, transactionId],
  );

  return result.rows[0];
}

export async function voidTransaction(
  client: PoolClient,
  householdId: string,
  transactionId: string,
  userId: string,
): Promise<{ id: string; voided_at: Date } | undefined> {
  const result = await client.query<{
    id: string;
    voided_at: Date;
  }>(TRANSACTION_QUERIES.void, [householdId, transactionId, userId]);

  return result.rows[0];
}

export async function getCreditCardPurchaseForUpdate(
  client: PoolClient,
  householdId: string,
  transactionId: string,
): Promise<CreditCardPurchaseForUpdateRow | undefined> {
  const result = await client.query<CreditCardPurchaseForUpdateRow>(
    TRANSACTION_QUERIES.getCreditCardPurchaseForUpdate,
    [householdId, transactionId],
  );

  return result.rows[0];
}

export async function lockCreditCardStatementsForPurchase(
  client: PoolClient,
  householdId: string,
  purchaseId: string,
): Promise<string[]> {
  const result = await client.query<{ id: string }>(
    TRANSACTION_QUERIES.lockCreditCardStatementsForPurchase,
    [householdId, purchaseId],
  );

  return result.rows.map((row) => row.id);
}

export async function hasCreditCardStatementPayments(
  client: PoolClient,
  householdId: string,
  statementIds: string[],
): Promise<boolean> {
  if (statementIds.length === 0) {
    return false;
  }

  const result = await client.query<{ has_payments: boolean }>(
    TRANSACTION_QUERIES.hasCreditCardStatementPayments,
    [householdId, statementIds],
  );

  return result.rows[0]?.has_payments ?? false;
}

export async function deleteCreditCardInstallmentsByPurchase(
  client: PoolClient,
  householdId: string,
  purchaseId: string,
): Promise<DeletedInstallmentRow[]> {
  const result = await client.query<DeletedInstallmentRow>(
    TRANSACTION_QUERIES.deleteCreditCardInstallmentsByPurchase,
    [householdId, purchaseId],
  );

  return result.rows;
}

export async function deleteEmptyCreditCardStatements(
  client: PoolClient,
  householdId: string,
  statementIds: string[],
): Promise<string[]> {
  if (statementIds.length === 0) {
    return [];
  }

  const result = await client.query<{ id: string }>(
    TRANSACTION_QUERIES.deleteEmptyCreditCardStatements,
    [householdId, statementIds],
  );

  return result.rows.map((row) => row.id);
}

export async function acquireTransactionIdempotencyLock(
  client: PoolClient,
  householdId: string,
  idempotencyKey: string,
): Promise<void> {
  await client.query(TRANSACTION_QUERIES.acquireIdempotencyLock, [
    householdId,
    idempotencyKey,
  ]);
}

export async function findTransactionIdempotencyKey(
  client: PoolClient,
  householdId: string,
  idempotencyKey: string,
): Promise<TransactionIdempotencyRow | undefined> {
  const result = await client.query<TransactionIdempotencyRow>(
    TRANSACTION_QUERIES.findIdempotencyKey,
    [householdId, idempotencyKey],
  );

  return result.rows[0];
}

export async function insertTransactionIdempotencyKey(
  client: PoolClient,
  params: InsertTransactionIdempotencyParams,
): Promise<void> {
  await client.query(TRANSACTION_QUERIES.insertIdempotencyKey, [
    params.householdId,
    params.idempotencyKey,
    params.requestHash,
    params.transactionId,
    params.creditCardPurchaseId,
    params.userId,
  ]);
}

export async function getTransactionRowById(
  client: PoolClient,
  householdId: string,
  transactionId: string,
): Promise<TransactionRow | undefined> {
  const result = await client.query<TransactionRow>(
    TRANSACTION_QUERIES.getRowById,
    [householdId, transactionId],
  );

  return result.rows[0];
}

export async function clearCreditCardIncomeAllocations(
  client: PoolClient,
  householdId: string,
  transactionId: string,
): Promise<string[]> {
  const result = await client.query<{ statement_id: string }>(
    TRANSACTION_QUERIES.clearCreditCardIncomeAllocations,
    [householdId, transactionId],
  );

  return [...new Set(result.rows.map((row) => row.statement_id))];
}

export async function syncCreditCardIncomeCredit(
  client: PoolClient,
  transactionId: string,
): Promise<string> {
  const result = await client.query<{ applied_amount: string }>(
    TRANSACTION_QUERIES.syncCreditCardIncomeCredit,
    [transactionId],
  );

  return result.rows[0]?.applied_amount ?? '0';
}

export async function reapplyCreditCardAdvancesToStatements(
  client: PoolClient,
  householdId: string,
  statementIds: string[],
): Promise<void> {
  if (statementIds.length === 0) {
    return;
  }

  const ordered = await client.query<{ id: string }>(
    TRANSACTION_QUERIES.listStatementsOrderedByIds,
    [householdId, statementIds],
  );

  for (const row of ordered.rows) {
    await client.query(TRANSACTION_QUERIES.applyCreditCardAdvancesToStatement, [
      row.id,
    ]);
  }
}
