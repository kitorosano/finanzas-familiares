import { AppError } from '../../errors/app-error.js';
import { ERROR_CODES } from '../../errors/error-codes.js';

import type {
  DashboardCreditCardsSummary,
  DashboardSummaryDbRow,
  DashboardSummaryQuery,
} from './dashboard.types.js';

export function isValidCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function parseDecimal(value: string): { digits: bigint; scale: number } {
  const trimmed = value.trim();
  const negative = trimmed.startsWith('-');
  const unsigned = negative || trimmed.startsWith('+') ? trimmed.slice(1) : trimmed;
  const [intPart = '0', fracPart = ''] = unsigned.split('.');
  const digits = BigInt(`${intPart}${fracPart}` || '0');
  return {
    digits: negative ? -digits : digits,
    scale: fracPart.length,
  };
}

function roundHalfUpScaledToCents(digits: bigint, scale: number): bigint {
  if (scale <= 2) {
    return digits * 10n ** BigInt(2 - scale);
  }

  const divisor = 10n ** BigInt(scale - 2);
  const quotient = digits / divisor;
  const remainder = digits % divisor;
  const half = divisor / 2n;

  if (remainder >= half) {
    return quotient + 1n;
  }
  return quotient;
}

export function toCents(decimalText: string): bigint {
  const { digits, scale } = parseDecimal(decimalText);
  return roundHalfUpScaledToCents(digits, scale);
}

function multiplyToCents(amountText: string, rateText: string): bigint {
  const a = parseDecimal(amountText);
  const b = parseDecimal(rateText);
  return roundHalfUpScaledToCents(a.digits * b.digits, a.scale + b.scale);
}

export function fromCents(cents: bigint): string {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const intPart = abs / 100n;
  const fracPart = (abs % 100n).toString().padStart(2, '0');
  return `${negative ? '-' : ''}${intPart.toString()}.${fracPart}`;
}

export function validatePeriodQuery(query: DashboardSummaryQuery): {
  from: string | null;
  to: string | null;
} {
  const { from, to } = query;

  if (
    (from !== undefined && to === undefined) ||
    (from === undefined && to !== undefined)
  ) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Both "from" and "to" query parameters must be provided together',
    );
  }

  if (from === undefined || to === undefined) {
    return { from: null, to: null };
  }

  if (!isValidCalendarDate(from) || !isValidCalendarDate(to)) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Invalid calendar date in "from" or "to" query parameter',
    );
  }

  if (from > to) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      '"from" date must be less than or equal to "to" date',
    );
  }

  return { from, to };
}

export function buildCreditCardsSummary(
  cards: DashboardSummaryDbRow['credit_cards'],
): DashboardCreditCardsSummary {
  if (cards.length === 0) {
    return {
      totalDebt: '0.00',
      totalDebtCurrencyCode: null,
      totalDebtBase: '0.00',
      conversionStatus: 'complete',
      unconvertedCardCount: 0,
    };
  }

  const cardsWithDebt = cards.filter(
    (card) => parseDecimal(card.debt_balance).digits > 0n,
  );
  const currencies = new Set(cardsWithDebt.map((card) => card.currency_code));
  const sameCurrency = currencies.size === 1;
  const singleCurrencyCode = sameCurrency
    ? cardsWithDebt[0]!.currency_code
    : null;
  const hasZeroDebtOnly = cardsWithDebt.length === 0;

  let totalDebtCents = 0n;
  let totalDebtBaseCents = 0n;
  let unconvertedCardCount = 0;

  for (const card of cards) {
    const debtRaw = parseDecimal(card.debt_balance);
    if (debtRaw.digits <= 0n) {
      continue;
    }

    const debtCents = toCents(card.debt_balance);
    totalDebtCents += debtCents;

    if (card.conversion_status === 'base_currency') {
      totalDebtBaseCents += debtCents;
    } else if (card.exchange_rate_to_base !== null) {
      totalDebtBaseCents += multiplyToCents(
        card.debt_balance,
        card.exchange_rate_to_base,
      );
    } else {
      unconvertedCardCount += 1;
    }
  }

  return {
    totalDebt: hasZeroDebtOnly
      ? '0.00'
      : sameCurrency
        ? fromCents(totalDebtCents)
        : null,
    totalDebtCurrencyCode: singleCurrencyCode,
    totalDebtBase: fromCents(totalDebtBaseCents),
    conversionStatus: unconvertedCardCount === 0 ? 'complete' : 'partial',
    unconvertedCardCount,
  };
}

export function calculatePercentage(
  numeratorCents: bigint,
  denominatorCents: bigint,
): number | null {
  if (denominatorCents <= 0n) {
    return null;
  }

  return Math.round((Number(numeratorCents) / Number(denominatorCents)) * 10000) / 100;
}
