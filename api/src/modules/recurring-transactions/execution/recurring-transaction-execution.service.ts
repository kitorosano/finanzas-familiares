import { withTransaction } from '../../../db/transaction.js';
import { AppError } from '../../../errors/app-error.js';
import { ERROR_CODES } from '../../../errors/error-codes.js';

import type { HouseholdScope } from '../../authorization/authorization.types.js';
import { getExchangeRateToBase } from '../../exchange-rates/exchange-rate.db.js';
import { createTransactionWithClient } from '../../transactions/transaction.service.js';
import type { CreateTransactionBody } from '../../transactions/transaction.types.js';
import {
  BASE_RETRY_DELAY_MS,
  DEFAULT_BATCH_SIZE,
  EXECUTION_SAVEPOINT,
  MAX_BATCH_SIZE,
  MAX_RETRY_DELAY_MS,
} from './recurring-transaction-execution.constants.js';

import { getRecurringTransactionById } from '../recurring-transaction.service.js';
import {
  advanceRecurringTransactionOccurrence,
  getRecurringTransactionExecutionById as getRecurringTransactionExecutionByIdFromDb,
  getRecurringTransactionExecutionForUpdate,
  listRecurringTransactionExecutions as listRecurringTransactionExecutionsFromDb,
  lockNextDueRecurringTransaction,
  markRecurringTransactionExecutionFailed,
  markRecurringTransactionExecutionSucceeded,
} from './recurring-transaction-execution.db.js';

import type {
  DueRecurringTransactionRow,
  ListRecurringTransactionExecutionsQuery,
  RecurringTransactionExecutionHistoryRow,
  RecurringTransactionExecutionProcessResult,
  RecurringTransactionExecutionResult,
  RecurringTransactionExecutionsListResult,
} from './recurring-transaction-execution.types.js';

import { calculateNextRecurringOccurrence } from './recurring-transaction-execution.utils.js';

function getRetryDelayMs(attemptNumber: number): number {
  const exponent = Math.min(Math.max(attemptNumber - 1, 0), 20);

  return Math.min(BASE_RETRY_DELAY_MS * 2 ** exponent, MAX_RETRY_DELAY_MS);
}

function getErrorDetails(error: unknown): {
  errorCode: string;
  errorMessage: string;
} {
  if (error instanceof AppError) {
    return {
      errorCode: error.code,
      errorMessage: error.message.slice(0, 2000),
    };
  }

  if (error instanceof Error) {
    return {
      errorCode: 'RECURRING_TRANSACTION_EXECUTION_FAILED',
      errorMessage: error.message.slice(0, 2000),
    };
  }

  return {
    errorCode: 'RECURRING_TRANSACTION_EXECUTION_FAILED',
    errorMessage: String(error).slice(0, 2000),
  };
}

function buildTransactionBody(
  recurring: DueRecurringTransactionRow,
  exchangeRateToBase: number,
): CreateTransactionBody {
  return {
    transactionType: recurring.transaction_type,
    status: 'posted',
    accountId: recurring.account_id,
    categoryId: recurring.category_id,
    amount: Number(recurring.amount),
    description: recurring.description,
    occurredAt: recurring.scheduled_at.toISOString(),
    exchangeRateToBase,
  };
}

async function processOneDueRecurringTransaction(
  householdId: string,
): Promise<RecurringTransactionExecutionProcessResult> {
  return withTransaction(async (client) => {
    const recurring = await lockNextDueRecurringTransaction(
      client,
      householdId,
    );

    if (!recurring) {
      return 'idle';
    }

    const scheduledDate = recurring.next_occurrence;

    const previousExecution = await getRecurringTransactionExecutionForUpdate(
      client,
      recurring.id,
      scheduledDate,
    );

    const nextAttemptNumber = (previousExecution?.attempt_count ?? 0) + 1;

    let nextOccurrence: string;
    let createdTransactionId: string | undefined;

    await client.query(`SAVEPOINT ${EXECUTION_SAVEPOINT}`);

    try {
      if (!recurring.created_by) {
        throw new Error(
          'La recurrencia no tiene un usuario creador disponible para registrar la operación',
        );
      }

      const amount = Number(recurring.amount);

      if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error('El importe de la recurrencia no es válido');
      }

      const exchangeRateToBase = await getExchangeRateToBase(
        client,
        recurring.currency_code,
        recurring.base_currency_code,
        scheduledDate,
      );

      if (exchangeRateToBase === undefined) {
        throw new AppError(
          400,
          ERROR_CODES.EXCHANGE_RATE_REQUIRED,
          `No existe una cotización histórica de ${recurring.currency_code} a ${recurring.base_currency_code} para ${scheduledDate}`,
        );
      }

      nextOccurrence = calculateNextRecurringOccurrence({
        startDate: recurring.start_date,
        currentOccurrence: scheduledDate,
        frequency: recurring.frequency,
        intervalValue: recurring.interval_value,
      });

      const scope: HouseholdScope = {
        householdId: recurring.household_id,
        userId: recurring.created_by,
      };

      const body = buildTransactionBody(recurring, exchangeRateToBase);

      const created = await createTransactionWithClient(client, scope, body);
      createdTransactionId = created.transaction.id;
    } catch (error) {
      await client.query(`ROLLBACK TO SAVEPOINT ${EXECUTION_SAVEPOINT}`);

      await client.query(`RELEASE SAVEPOINT ${EXECUTION_SAVEPOINT}`);

      const errorDetails = getErrorDetails(error);

      const nextRetryAt = new Date(
        Date.now() + getRetryDelayMs(nextAttemptNumber),
      );

      await markRecurringTransactionExecutionFailed(client, {
        recurringTransactionId: recurring.id,
        scheduledDate,
        nextRetryAt,
        errorCode: errorDetails.errorCode,
        errorMessage: errorDetails.errorMessage,
      });

      return 'failed';
    }

    await client.query(`RELEASE SAVEPOINT ${EXECUTION_SAVEPOINT}`);

    if (!createdTransactionId) {
      throw new Error('Created transaction identifier is missing');
    }

    const transactionExecutionId =
      await markRecurringTransactionExecutionSucceeded(
        client,
        recurring.id,
        scheduledDate,
        createdTransactionId,
      );

    if (!transactionExecutionId) {
      throw new Error(
        'Recurring transaction execution success was not recorded',
      );
    }

    const advanced = await advanceRecurringTransactionOccurrence(
      client,
      recurring.household_id,
      recurring.id,
      scheduledDate,
      nextOccurrence,
    );

    if (!advanced) {
      throw new Error(
        'Recurring transaction next occurrence could not be advanced',
      );
    }

    return 'succeeded';
  });
}

export async function executeDueRecurringTransactions(
  scope: HouseholdScope,
  batchSize = DEFAULT_BATCH_SIZE,
): Promise<RecurringTransactionExecutionResult> {
  if (
    !Number.isInteger(batchSize) ||
    batchSize < 1 ||
    batchSize > MAX_BATCH_SIZE
  ) {
    throw new RangeError(
      `batchSize must be an integer between 1 and ${MAX_BATCH_SIZE}`,
    );
  }

  const result: RecurringTransactionExecutionResult = {
    processed: 0,
    succeeded: 0,
    failed: 0,
    skipped: 0,
  };

  while (result.processed < batchSize) {
    const processResult = await processOneDueRecurringTransaction(
      scope.householdId,
    );

    if (processResult === 'idle') {
      break;
    }

    result.processed += 1;

    if (processResult === 'succeeded') {
      result.succeeded += 1;
    } else {
      result.failed += 1;
    }
  }

  return result;
}

export async function listRecurringTransactionExecutions(
  scope: HouseholdScope,
  filters: ListRecurringTransactionExecutionsQuery,
): Promise<RecurringTransactionExecutionsListResult> {
  if (
    filters.scheduledDateFrom !== undefined &&
    filters.scheduledDateTo !== undefined &&
    filters.scheduledDateFrom > filters.scheduledDateTo
  ) {
    throw new AppError(
      400,
      ERROR_CODES.INVALID_RECURRING_TRANSACTION_DATE_RANGE,
      'La fecha inicial del filtro no puede ser posterior a la fecha final',
    );
  }

  return listRecurringTransactionExecutionsFromDb(scope.householdId, filters);
}

export async function listRecurringTransactionExecutionsById(
  scope: HouseholdScope,
  recurringTransactionId: string,
  filters: Omit<
    ListRecurringTransactionExecutionsQuery,
    'recurringTransactionId'
  >,
): Promise<RecurringTransactionExecutionsListResult> {
  await getRecurringTransactionById(scope, recurringTransactionId);

  return listRecurringTransactionExecutions(scope, {
    ...filters,
    recurringTransactionId,
  });
}

export async function getRecurringTransactionExecutionById(
  scope: HouseholdScope,
  executionId: string,
): Promise<RecurringTransactionExecutionHistoryRow> {
  const execution = await getRecurringTransactionExecutionByIdFromDb(
    scope.householdId,
    executionId,
  );

  if (!execution) {
    throw new AppError(
      404,
      ERROR_CODES.RECURRING_TRANSACTION_NOT_FOUND,
      'No se encontró la ejecución del movimiento recurrente en el hogar',
    );
  }

  return execution;
}
