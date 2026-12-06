import type { CurrencyCode } from '../../../types/money.js';
import { RECURRING_TRANSACTION_EXECUTION_STATUSES } from '../recurring-transaction.constants.js';
import {
  RecurringTransactionFrequency,
  RecurringTransactionType,
} from '../recurring-transaction.types.js';
import { PROCESS_RESULTS } from './recurring-transaction-execution.constants.js';

export type RecurringTransactionExecutionStatus =
  (typeof RECURRING_TRANSACTION_EXECUTION_STATUSES)[number];

export type RecurringTransactionExecutionProcessResult =
  (typeof PROCESS_RESULTS)[number];

export interface RecurringTransactionExecutionRow {
  id: string;

  recurringTransactionId: string;
  scheduledDate: string;

  status: RecurringTransactionExecutionStatus;

  transactionId: string | null;

  attemptCount: number;
  lastAttemptAt: Date;
  nextRetryAt: Date | null;

  executedAt: Date | null;

  errorCode: string | null;
  errorMessage: string | null;

  createdAt: Date;
  updatedAt: Date;
}

export interface RecurringTransactionExecutionForUpdateRow {
  id: string;

  recurring_transaction_id: string;
  scheduled_date: string;

  status: RecurringTransactionExecutionStatus;

  transaction_id: string | null;

  attempt_count: number;
  last_attempt_at: Date;
  next_retry_at: Date | null;

  executed_at: Date | null;

  error_code: string | null;
  error_message: string | null;

  created_at: Date;
  updated_at: Date;
}

export interface DueRecurringTransactionRow {
  id: string;

  household_id: string;

  transaction_type: RecurringTransactionType;
  description: string;
  amount: string;
  currency_code: CurrencyCode;

  account_id: string;
  category_id: string;

  frequency: RecurringTransactionFrequency;
  interval_value: number;

  start_date: string;
  end_date: string | null;
  next_occurrence: string;

  scheduled_at: Date;

  created_by: string | null;

  base_currency_code: CurrencyCode;
  time_zone: string;
}

export interface RecurringTransactionExecutionResult {
  processed: number;
  succeeded: number;
  failed: number;
  skipped: number;
}

export interface RecurringTransactionExecutionParams {
  executionId: string;
}

export interface ListRecurringTransactionExecutionsQuery {
  recurringTransactionId?: string;
  status?: RecurringTransactionExecutionStatus;
  scheduledDateFrom?: string;
  scheduledDateTo?: string;
  limit?: number;
  offset?: number;
}

export interface RecurringTransactionExecutionHistoryRow
  extends RecurringTransactionExecutionRow {
  recurringTransactionDescription: string;
  transactionType: RecurringTransactionType;
  amount: string;
  currencyCode: CurrencyCode;
}

export interface RecurringTransactionExecutionsListResult {
  data: RecurringTransactionExecutionHistoryRow[];
  pagination: {
    limit: number;
    offset: number;
    total: number;
  };
}
