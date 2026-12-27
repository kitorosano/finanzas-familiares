import type {
  CreateTransactionInput,
  UpdateTransactionInput,
} from '../../types/models';
import { normalizeOccurredAt } from './client';

export function cleanTransactionCreatePayload(
  input: CreateTransactionInput,
): Record<string, unknown> {
  const base: Record<string, unknown> = {
    transactionType: input.transactionType,
    accountId: input.accountId,
    amount: input.amount,
  };

  const occurredAt = normalizeOccurredAt(input.occurredAt);
  if (occurredAt) base.occurredAt = occurredAt;
  if (input.description !== undefined) {
    base.description =
      input.description === null ? null : input.description.trim() || null;
    if (base.description === null) delete base.description;
  }
  if (input.notes !== undefined) {
    base.notes = input.notes === null ? null : input.notes.trim() || null;
    if (base.notes === null) delete base.notes;
  }
  if (input.status) base.status = input.status;
  if (input.exchangeRateToBase !== undefined && input.exchangeRateToBase > 0) {
    base.exchangeRateToBase = input.exchangeRateToBase;
  }

  if (input.transactionType === 'transfer') {
    base.transferAccountId = input.transferAccountId;
    base.transferAmount = input.transferAmount;
    if (
      input.transferExchangeRateToBase !== undefined &&
      input.transferExchangeRateToBase > 0
    ) {
      base.transferExchangeRateToBase = input.transferExchangeRateToBase;
    }
  } else {
    base.categoryId = input.categoryId;
    if (
      input.installmentsCount !== undefined &&
      input.installmentsCount >= 1
    ) {
      base.installmentsCount = Math.trunc(input.installmentsCount);
    }
  }

  return base;
}

export function cleanTransactionUpdatePayload(
  input: UpdateTransactionInput,
): Record<string, unknown> {
  const allowedKeys: Array<keyof UpdateTransactionInput> = [
    'accountId',
    'amount',
    'occurredAt',
    'description',
    'notes',
    'status',
    'exchangeRateToBase',
    'categoryId',
    'transferAccountId',
    'transferAmount',
    'transferExchangeRateToBase',
  ];

  const out: Record<string, unknown> = {};
  for (const key of allowedKeys) {
    const value = input[key];
    if (value === undefined) continue;
    if (key === 'occurredAt') {
      const normalized = normalizeOccurredAt(value as string);
      if (normalized) out.occurredAt = normalized;
      continue;
    }
    if (key === 'description' || key === 'notes') {
      out[key] =
        value === null
          ? null
          : (value as string).trim() === ''
            ? null
            : (value as string).trim();
      continue;
    }
    if (typeof value === 'string' && value.trim() === '') continue;
    out[key] = value;
  }
  return out;
}
