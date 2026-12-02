import { withTransaction } from '../../db/transaction.js';
import { AppError } from '../../errors/app-error.js';
import { ERROR_CODES } from '../../errors/error-codes.js';

import { setAuditActor } from '../audit/audit-context.js';
import { writeAuditLog } from '../audit/audit.db.js';

import type { HouseholdScope } from '../authorization/authorization.types.js';

import {
  createExchangeRate as createExchangeRateInDb,
  listExchangeRates as listExchangeRatesFromDb,
} from './exchange-rate.db.js';

import type {
  CreateExchangeRateBody,
  ExchangeRateRow,
  ListExchangeRatesQuery,
} from './exchange-rate.types.js';

function validateCurrencyPair(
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

function validateDateRange(effectiveFrom?: string, effectiveTo?: string): void {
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

function normalizeSource(source: string): string {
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

function normalizeNotes(notes: string | null | undefined): string | null {
  if (notes == null) {
    return null;
  }

  const normalized = notes.trim();

  return normalized.length > 0 ? normalized : null;
}

function getExchangeRateAuditValues(exchangeRate: ExchangeRateRow) {
  return {
    fromCurrencyCode: exchangeRate.fromCurrencyCode,
    toCurrencyCode: exchangeRate.toCurrencyCode,
    effectiveDate: exchangeRate.effectiveDate,
    rate: exchangeRate.rate,
    source: exchangeRate.source,
    notes: exchangeRate.notes,
  };
}

function isExchangeRateConflict(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === '23505'
  );
}

export async function listExchangeRates(
  _scope: HouseholdScope,
  filters: ListExchangeRatesQuery,
) {
  validateDateRange(filters.effectiveFrom, filters.effectiveTo);

  return listExchangeRatesFromDb(filters);
}

export async function createExchangeRate(
  scope: HouseholdScope,
  body: CreateExchangeRateBody,
): Promise<ExchangeRateRow> {
  validateCurrencyPair(body.fromCurrencyCode, body.toCurrencyCode);

  const source = normalizeSource(body.source);
  const notes = normalizeNotes(body.notes);

  try {
    return await withTransaction(async (client) => {
      await setAuditActor(client, scope.userId);

      const exchangeRate = await createExchangeRateInDb(client, {
        ...body,
        source,
        notes,
      });

      if (!exchangeRate) {
        throw new Error('Exchange rate insert did not return a row');
      }

      await writeAuditLog(client, scope, {
        action: 'create',
        entityName: 'exchange_rates',
        entityId: exchangeRate.id,
        newValues: getExchangeRateAuditValues(exchangeRate),
      });

      return exchangeRate;
    });
  } catch (error) {
    if (isExchangeRateConflict(error)) {
      throw new AppError(
        409,
        ERROR_CODES.EXCHANGE_RATE_ALREADY_EXISTS,
        'Ya existe una cotización para ese par de monedas, fecha y fuente',
      );
    }

    throw error;
  }
}
