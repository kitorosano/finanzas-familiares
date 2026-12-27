import { withTransaction } from '../../db/transaction.js';
import { AppError } from '../../errors/app-error.js';
import { ERROR_CODES } from '../../errors/error-codes.js';

import { setAuditActor } from '../audit/audit-context.js';
import { writeAuditLog } from '../audit/audit.db.js';

import type { HouseholdScope } from '../authorization/authorization.types.js';

import {
  createExchangeRate as createExchangeRateInDb,
  deleteExchangeRate as deleteExchangeRateInDb,
  getExchangeRateById as getExchangeRateByIdFromDb,
  getExchangeRateForUpdate,
  listExchangeRates as listExchangeRatesFromDb,
  updateExchangeRate as updateExchangeRateInDb,
} from './exchange-rate.db.js';

import type {
  CreateExchangeRateBody,
  ExchangeRateRow,
  ListExchangeRatesQuery,
  UpdateExchangeRateBody,
} from './exchange-rate.types.js';

import {
  getExchangeRateAuditValues,
  normalizeNotes,
  normalizeSource,
  throwIfExchangeRateConflict,
  validateCurrencyPair,
  validateDateRange,
} from './exchange-rate.utils.js';

export async function listExchangeRates(
  _scope: HouseholdScope,
  filters: ListExchangeRatesQuery,
) {
  validateDateRange(filters.effectiveFrom, filters.effectiveTo);

  return listExchangeRatesFromDb(filters);
}

export async function getExchangeRateById(
  _scope: HouseholdScope,
  exchangeRateId: string,
): Promise<ExchangeRateRow> {
  const exchangeRate = await getExchangeRateByIdFromDb(exchangeRateId);

  if (!exchangeRate) {
    throw new AppError(
      404,
      ERROR_CODES.EXCHANGE_RATE_NOT_FOUND,
      'No se encontró la cotización',
    );
  }

  return exchangeRate;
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
    throwIfExchangeRateConflict(error);
  }
}

export async function updateExchangeRate(
  scope: HouseholdScope,
  exchangeRateId: string,
  body: UpdateExchangeRateBody,
): Promise<ExchangeRateRow> {
  try {
    return await withTransaction(async (client) => {
      await setAuditActor(client, scope.userId);

      const current = await getExchangeRateForUpdate(client, exchangeRateId);

      if (!current) {
        throw new AppError(
          404,
          ERROR_CODES.EXCHANGE_RATE_NOT_FOUND,
          'No se encontró la cotización',
        );
      }

      const fromCurrencyCode =
        body.fromCurrencyCode ?? current.fromCurrencyCode;
      const toCurrencyCode = body.toCurrencyCode ?? current.toCurrencyCode;

      validateCurrencyPair(fromCurrencyCode, toCurrencyCode);

      const effectiveDate = body.effectiveDate ?? current.effectiveDate;
      const rate = body.rate !== undefined ? body.rate : current.rate;
      const source =
        body.source !== undefined
          ? normalizeSource(body.source)
          : current.source;
      const notes =
        body.notes !== undefined ? normalizeNotes(body.notes) : current.notes;

      const updated = await updateExchangeRateInDb(client, exchangeRateId, {
        fromCurrencyCode,
        toCurrencyCode,
        effectiveDate,
        rate,
        source,
        notes,
      });

      if (!updated) {
        throw new Error('Exchange rate update did not affect a row');
      }

      await writeAuditLog(client, scope, {
        action: 'update',
        entityName: 'exchange_rates',
        entityId: updated.id,
        oldValues: getExchangeRateAuditValues(current),
        newValues: getExchangeRateAuditValues(updated),
      });

      return updated;
    });
  } catch (error) {
    throwIfExchangeRateConflict(error);
  }
}

export async function deleteExchangeRate(
  scope: HouseholdScope,
  exchangeRateId: string,
): Promise<void> {
  await withTransaction(async (client) => {
    await setAuditActor(client, scope.userId);

    const current = await getExchangeRateForUpdate(client, exchangeRateId);

    if (!current) {
      throw new AppError(
        404,
        ERROR_CODES.EXCHANGE_RATE_NOT_FOUND,
        'No se encontró la cotización',
      );
    }

    await deleteExchangeRateInDb(client, exchangeRateId);

    await writeAuditLog(client, scope, {
      action: 'delete',
      entityName: 'exchange_rates',
      entityId: current.id,
      oldValues: getExchangeRateAuditValues(current),
    });
  });
}
