import { AppError } from '../../../errors/app-error.js';
import { CreateTransactionBody } from '../../transactions/transaction.types.js';
import { RecurringTransactionFrequency } from '../recurring-transaction.types.js';
import {
  BASE_RETRY_DELAY_MS,
  MAX_RETRY_DELAY_MS,
} from './recurring-transaction-execution.constants.js';
import { DueRecurringTransactionRow } from './recurring-transaction-execution.types.js';

interface CalculateNextOccurrenceParams {
  startDate: string;
  currentOccurrence: string;
  frequency: RecurringTransactionFrequency;
  intervalValue: number;
}

interface DateParts {
  year: number;
  month: number;
  day: number;
}

function parseDateOnly(value: string, fieldName: string): DateParts {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  if (!match) {
    throw new Error(`Invalid ${fieldName}: expected YYYY-MM-DD`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (
    year < 1 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > getDaysInMonth(year, month)
  ) {
    throw new Error(`Invalid ${fieldName}: ${value}`);
  }

  return { year, month, day };
}

function formatDateOnly(parts: DateParts): string {
  const year = String(parts.year).padStart(4, '0');
  const month = String(parts.month).padStart(2, '0');
  const day = String(parts.day).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function getDaysInMonth(year: number, month: number): number {
  const daysPerMonth = [
    31,
    isLeapYear(year) ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];

  return daysPerMonth[month - 1] ?? 0;
}

function isLeapYear(year: number): boolean {
  return year % 400 === 0 || (year % 4 === 0 && year % 100 !== 0);
}

function toUtcDate(parts: DateParts): Date {
  const date = new Date(0);

  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(parts.year, parts.month - 1, parts.day);

  return date;
}

function fromUtcDate(date: Date): DateParts {
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}

function addDays(dateParts: DateParts, days: number): string {
  const date = toUtcDate(dateParts);

  date.setUTCDate(date.getUTCDate() + days);

  return formatDateOnly(fromUtcDate(date));
}

function getNextMonthlyOccurrence(
  startDate: DateParts,
  currentOccurrence: DateParts,
  intervalValue: number,
): string {
  const startMonthIndex = startDate.year * 12 + startDate.month - 1;

  const currentMonthIndex =
    currentOccurrence.year * 12 + currentOccurrence.month - 1;

  const elapsedMonths = currentMonthIndex - startMonthIndex;

  const nextIntervalIndex = Math.floor(elapsedMonths / intervalValue) + 1;

  const targetMonthIndex = startMonthIndex + nextIntervalIndex * intervalValue;

  const targetYear = Math.floor(targetMonthIndex / 12);
  const targetMonth = (targetMonthIndex % 12) + 1;

  const targetDay = Math.min(
    startDate.day,
    getDaysInMonth(targetYear, targetMonth),
  );

  return formatDateOnly({
    year: targetYear,
    month: targetMonth,
    day: targetDay,
  });
}

function getNextYearlyOccurrence(
  startDate: DateParts,
  currentOccurrence: DateParts,
  intervalValue: number,
): string {
  const elapsedYears = currentOccurrence.year - startDate.year;

  const nextIntervalIndex = Math.floor(elapsedYears / intervalValue) + 1;

  const targetYear = startDate.year + nextIntervalIndex * intervalValue;

  const targetDay = Math.min(
    startDate.day,
    getDaysInMonth(targetYear, startDate.month),
  );

  return formatDateOnly({
    year: targetYear,
    month: startDate.month,
    day: targetDay,
  });
}

export function calculateNextRecurringOccurrence(
  params: CalculateNextOccurrenceParams,
): string {
  const { startDate, currentOccurrence, frequency, intervalValue } = params;

  const start = parseDateOnly(startDate, 'startDate');
  const current = parseDateOnly(currentOccurrence, 'currentOccurrence');

  if (
    !Number.isInteger(intervalValue) ||
    intervalValue < 1 ||
    intervalValue > 3650
  ) {
    throw new Error(
      'Invalid intervalValue: expected an integer between 1 and 3650',
    );
  }

  if (currentOccurrence < startDate) {
    throw new Error('currentOccurrence cannot be before startDate');
  }

  switch (frequency) {
    case 'daily':
      return addDays(current, intervalValue);

    case 'weekly':
      return addDays(current, intervalValue * 7);

    case 'monthly':
      return getNextMonthlyOccurrence(start, current, intervalValue);

    case 'yearly':
      return getNextYearlyOccurrence(start, current, intervalValue);

    default: {
      const exhaustiveCheck: never = frequency;
      throw new Error(`Unsupported recurrence frequency: ${exhaustiveCheck}`);
    }
  }
}

export function isRecurringOccurrenceWithinEndDate(
  occurrenceDate: string,
  endDate: string | null,
): boolean {
  if (endDate === null) {
    return true;
  }

  parseDateOnly(occurrenceDate, 'occurrenceDate');
  parseDateOnly(endDate, 'endDate');

  // ISO YYYY-MM-DD dates can be compared lexicographically.
  return occurrenceDate <= endDate;
}

export function getRetryDelayMs(attemptNumber: number): number {
  const exponent = Math.min(Math.max(attemptNumber - 1, 0), 20);

  return Math.min(BASE_RETRY_DELAY_MS * 2 ** exponent, MAX_RETRY_DELAY_MS);
}

export function getErrorDetails(error: unknown): {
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

export function buildTransactionBody(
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
