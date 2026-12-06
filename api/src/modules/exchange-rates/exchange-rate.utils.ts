import { AppError } from '../../errors/app-error.js';
import { ERROR_CODES } from '../../errors/error-codes.js';

import type { ExchangeRateRow } from './exchange-rate.types.js';

export function validateCurrencyPair(
  fromCurrencyCode: string,
  toCurrencyCode: string,
): void {
  if (fromCurrencyCode === toCurrencyCode) {
    throw new AppError(
      400,
      ERROR_CODES.INVALID_EXCHANGE_RATE_CURRENCY_PAIR,
      'La moneda de origen y destino deben ser diferentes',
    );
  }
}

export function validateDateRange(
  effectiveFrom?: string,
  effectiveTo?: string,
): void {
  if (
    effectiveFrom !== undefined &&
    effectiveTo !== undefined &&
    effectiveFrom > effectiveTo
  ) {
    throw new AppError(
      400,
      ERROR_CODES.INVALID_EXCHANGE_RATE_DATE_RANGE,
      'La fecha inicial no puede ser posterior a la fecha final',
    );
  }
}

export function normalizeSource(source: string): string {
  const normalized = source.trim();

  if (!normalized) {
    throw new AppError(
      400,
      ERROR_CODES.INVALID_EXCHANGE_RATE_SOURCE,
      'La fuente de la cotización no puede estar vacía',
    );
  }

  return normalized;
}

export function normalizeNotes(
  notes: string | null | undefined,
): string | null {
  if (notes == null) {
    return null;
  }

  const normalized = notes.trim();

  return normalized.length > 0 ? normalized : null;
}

export function getExchangeRateAuditValues(exchangeRate: ExchangeRateRow) {
  return {
    fromCurrencyCode: exchangeRate.fromCurrencyCode,
    toCurrencyCode: exchangeRate.toCurrencyCode,
    effectiveDate: exchangeRate.effectiveDate,
    rate: exchangeRate.rate,
    source: exchangeRate.source,
    notes: exchangeRate.notes,
  };
}

export function isExchangeRateConflict(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === '23505'
  );
}

export function throwIfExchangeRateConflict(error: unknown): never {
  if (isExchangeRateConflict(error)) {
    throw new AppError(
      409,
      ERROR_CODES.EXCHANGE_RATE_ALREADY_EXISTS,
      'Ya existe una cotización para ese par de monedas, fecha y fuente',
    );
  }

  throw error;
}
