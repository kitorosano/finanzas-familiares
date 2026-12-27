import { createHash } from 'node:crypto';

import { AppError } from '../../errors/app-error.js';
import { ERROR_CODES } from '../../errors/error-codes.js';
import type { CurrencyCode } from '../../types/money.js';
import { isPositiveFiniteNumber } from '../../utils/validation.js';

import { TRANSACTION_IDEMPOTENCY_KEY_MAX_LENGTH } from './transaction.constants.js';
import type { CreateTransactionBody } from './transaction.types.js';

const IDEMPOTENCY_KEY_PATTERN = /^[\x21-\x7E]+$/;

export function parseIdempotencyKey(
  rawHeader: string | string[] | undefined,
): string | null {
  if (rawHeader === undefined) {
    return null;
  }

  if (Array.isArray(rawHeader)) {
    throw new AppError(
      400,
      ERROR_CODES.INVALID_IDEMPOTENCY_KEY,
      'El encabezado Idempotency-Key debe enviarse una sola vez',
    );
  }

  const trimmed = rawHeader.trim();

  if (
    trimmed.length === 0 ||
    trimmed.length > TRANSACTION_IDEMPOTENCY_KEY_MAX_LENGTH ||
    !IDEMPOTENCY_KEY_PATTERN.test(trimmed)
  ) {
    throw new AppError(
      400,
      ERROR_CODES.INVALID_IDEMPOTENCY_KEY,
      `El encabezado Idempotency-Key debe tener entre 1 y ${TRANSACTION_IDEMPOTENCY_KEY_MAX_LENGTH} caracteres ASCII visibles sin espacios`,
    );
  }

  return trimmed;
}

function canonicalizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalizeValue);
  }

  if (value !== null && typeof value === 'object') {
    const sortedEntries = Object.entries(value as Record<string, unknown>)
      .filter(([, entryValue]) => entryValue !== undefined)
      .sort(([keyA], [keyB]) => keyA.localeCompare(keyB))
      .map(([key, entryValue]) => [key, canonicalizeValue(entryValue)]);

    return Object.fromEntries(sortedEntries);
  }

  return value;
}

export function hashTransactionCreatePayload(
  body: CreateTransactionBody,
): string {
  const canonicalJson = JSON.stringify(canonicalizeValue(body));

  return createHash('sha256').update(canonicalJson).digest('hex');
}

export function resolveExchangeRate(
  suppliedRate: number | undefined,
  currencyCode: CurrencyCode,
  baseCurrencyCode: CurrencyCode,
): number {
  if (currencyCode === baseCurrencyCode) {
    if (suppliedRate !== undefined && suppliedRate !== 1) {
      throw new AppError(
        400,
        ERROR_CODES.INVALID_EXCHANGE_RATE,
        `La tasa de cambio debe ser 1 para la moneda base (${baseCurrencyCode})`,
      );
    }

    return 1;
  }

  if (suppliedRate === undefined || !isPositiveFiniteNumber(suppliedRate)) {
    throw new AppError(
      400,
      ERROR_CODES.EXCHANGE_RATE_REQUIRED,
      `Se requiere una tasa de cambio válida para ${currencyCode}`,
    );
  }

  return suppliedRate;
}
