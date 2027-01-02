import type {
  ChangePasswordInput,
  CreateBudgetInput,
  CreateRecurringTransactionInput,
  CreateSavingsGoalContributionInput,
  CreateSavingsGoalInput,
  CreateTagInput,
  CreateTransactionInput,
  PayCreditCardInput,
  UpdateBudgetInput,
  UpdateHouseholdInput,
  UpdateProfileInput,
  UpdateRecurringTransactionInput,
  UpdateSavingsGoalInput,
  UpdateTagInput,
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

  if (Array.isArray(input.tagIds) && input.tagIds.length > 0) {
    const uniqueTagIds = Array.from(
      new Set(input.tagIds.map((id) => id.trim()).filter(Boolean)),
    );
    if (uniqueTagIds.length > 0) {
      base.tagIds = uniqueTagIds;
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
    'installmentsCount',
    'categoryId',
    'transferAccountId',
    'transferAmount',
    'transferExchangeRateToBase',
    'tagIds',
  ];

  const out: Record<string, unknown> = {};
  for (const key of allowedKeys) {
    const value = input[key];
    if (value === undefined) continue;
    if (key === 'tagIds') {
      if (Array.isArray(value)) {
        out.tagIds = Array.from(
          new Set(value.map((id) => id.trim()).filter(Boolean)),
        );
      }
      continue;
    }
    if (key === 'installmentsCount') {
      if (typeof value === 'number' && value >= 1) {
        out.installmentsCount = Math.trunc(value);
      }
      continue;
    }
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

function cleanOptionalNullableText(
  value: string | null | undefined,
  mode: 'create' | 'update',
): { include: boolean; value: string | null } {
  if (value === undefined) return { include: false, value: null };
  if (value === null) {
    return mode === 'update'
      ? { include: true, value: null }
      : { include: false, value: null };
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return mode === 'update'
      ? { include: true, value: null }
      : { include: false, value: null };
  }
  return { include: true, value: trimmed };
}

export function cleanPayCreditCardPayload(
  input: PayCreditCardInput,
): Record<string, unknown> {
  const out: Record<string, unknown> = {
    sourceAccountId: input.sourceAccountId,
    amount: input.amount,
  };
  if (input.exchangeRateToBase !== undefined && input.exchangeRateToBase > 0) {
    out.exchangeRateToBase = input.exchangeRateToBase;
  }
  if (input.sourceAmount !== undefined && input.sourceAmount > 0) {
    out.sourceAmount = input.sourceAmount;
  }
  if (
    input.sourceExchangeRateToBase !== undefined &&
    input.sourceExchangeRateToBase > 0
  ) {
    out.sourceExchangeRateToBase = input.sourceExchangeRateToBase;
  }
  const occurredAt = normalizeOccurredAt(input.occurredAt);
  if (occurredAt) out.occurredAt = occurredAt;
  const notes = cleanOptionalNullableText(input.notes, 'create');
  if (notes.include) out.notes = notes.value;
  return out;
}

export function cleanBudgetCreatePayload(
  input: CreateBudgetInput,
): Record<string, unknown> {
  const out: Record<string, unknown> = {
    categoryId: input.categoryId,
    periodStart: input.periodStart,
    periodEnd: input.periodEnd,
    amount: input.amount,
    currencyCode: input.currencyCode,
  };
  const name = cleanOptionalNullableText(input.name, 'create');
  if (name.include) out.name = name.value;
  if (input.exchangeRateToBase !== undefined && input.exchangeRateToBase > 0) {
    out.exchangeRateToBase = input.exchangeRateToBase;
  }
  const notes = cleanOptionalNullableText(input.notes, 'create');
  if (notes.include) out.notes = notes.value;
  return out;
}

export function cleanBudgetUpdatePayload(
  input: UpdateBudgetInput,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const name = cleanOptionalNullableText(input.name, 'update');
  if (name.include) out.name = name.value;
  if (input.categoryId) out.categoryId = input.categoryId;
  if (input.periodStart) out.periodStart = input.periodStart;
  if (input.periodEnd) out.periodEnd = input.periodEnd;
  if (input.amount !== undefined) out.amount = input.amount;
  if (input.currencyCode) out.currencyCode = input.currencyCode;
  if (input.exchangeRateToBase !== undefined && input.exchangeRateToBase > 0) {
    out.exchangeRateToBase = input.exchangeRateToBase;
  }
  const notes = cleanOptionalNullableText(input.notes, 'update');
  if (notes.include) out.notes = notes.value;
  if (input.isActive !== undefined) out.isActive = input.isActive;
  return out;
}

export function cleanSavingsGoalCreatePayload(
  input: CreateSavingsGoalInput,
): Record<string, unknown> {
  const out: Record<string, unknown> = {
    name: input.name.trim(),
    targetAmount: input.targetAmount,
    currencyCode: input.currencyCode,
  };
  const desc = cleanOptionalNullableText(input.description, 'create');
  if (desc.include) out.description = desc.value;
  const targetDate = cleanOptionalNullableText(input.targetDate, 'create');
  if (targetDate.include) out.targetDate = targetDate.value;
  return out;
}

export function cleanSavingsGoalUpdatePayload(
  input: UpdateSavingsGoalInput,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (input.name !== undefined && input.name.trim()) {
    out.name = input.name.trim();
  }
  const desc = cleanOptionalNullableText(input.description, 'update');
  if (desc.include) out.description = desc.value;
  if (input.targetAmount !== undefined) out.targetAmount = input.targetAmount;
  if (input.currencyCode) out.currencyCode = input.currencyCode;
  const targetDate = cleanOptionalNullableText(input.targetDate, 'update');
  if (targetDate.include) out.targetDate = targetDate.value;
  if (input.status) out.status = input.status;
  return out;
}

export function cleanContributionCreatePayload(
  input: CreateSavingsGoalContributionInput,
): Record<string, unknown> {
  const out: Record<string, unknown> = {
    sourceAccountId: input.sourceAccountId,
    destinationAccountId: input.destinationAccountId,
    amount: input.amount,
  };
  if (input.sourceAmount !== undefined && input.sourceAmount > 0) {
    out.sourceAmount = input.sourceAmount;
  }
  if (input.exchangeRateToBase !== undefined && input.exchangeRateToBase > 0) {
    out.exchangeRateToBase = input.exchangeRateToBase;
  }
  if (
    input.transferExchangeRateToBase !== undefined &&
    input.transferExchangeRateToBase > 0
  ) {
    out.transferExchangeRateToBase = input.transferExchangeRateToBase;
  }
  const occurredAt = normalizeOccurredAt(input.occurredAt);
  if (occurredAt) out.occurredAt = occurredAt;
  const notes = cleanOptionalNullableText(input.notes, 'create');
  if (notes.include) out.notes = notes.value;
  return out;
}

export function cleanRecurringCreatePayload(
  input: CreateRecurringTransactionInput,
): Record<string, unknown> {
  const out: Record<string, unknown> = {
    transactionType: input.transactionType,
    description: input.description.trim(),
    amount: input.amount,
    accountId: input.accountId,
    categoryId: input.categoryId,
    frequency: input.frequency,
    startDate: input.startDate,
  };
  if (input.intervalValue !== undefined && input.intervalValue >= 1) {
    out.intervalValue = Math.trunc(input.intervalValue);
  }
  const endDate = cleanOptionalNullableText(input.endDate, 'create');
  if (endDate.include) out.endDate = endDate.value;
  return out;
}

export function cleanRecurringUpdatePayload(
  input: UpdateRecurringTransactionInput,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (input.transactionType) out.transactionType = input.transactionType;
  if (input.description !== undefined && input.description.trim()) {
    out.description = input.description.trim();
  }
  if (input.amount !== undefined) out.amount = input.amount;
  if (input.accountId) out.accountId = input.accountId;
  if (input.categoryId) out.categoryId = input.categoryId;
  if (input.frequency) out.frequency = input.frequency;
  if (input.intervalValue !== undefined && input.intervalValue >= 1) {
    out.intervalValue = Math.trunc(input.intervalValue);
  }
  if (input.startDate) out.startDate = input.startDate;
  const endDate = cleanOptionalNullableText(input.endDate, 'update');
  if (endDate.include) out.endDate = endDate.value;
  if (input.isActive !== undefined) out.isActive = input.isActive;
  return out;
}

export function cleanHouseholdUpdatePayload(
  input: UpdateHouseholdInput,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (input.name !== undefined) {
    const trimmed = input.name.trim();
    if (trimmed) out.name = trimmed;
  }
  if (input.baseCurrencyCode) {
    out.baseCurrencyCode = input.baseCurrencyCode;
  }
  if (input.timeZone !== undefined) {
    const trimmed = input.timeZone.trim();
    if (trimmed) out.timeZone = trimmed;
  }
  if (
    input.cardDueAlertDays !== undefined &&
    Number.isFinite(input.cardDueAlertDays)
  ) {
    out.cardDueAlertDays = Math.trunc(input.cardDueAlertDays);
  }
  if (
    input.budgetAlertWarningPct !== undefined &&
    Number.isFinite(input.budgetAlertWarningPct)
  ) {
    out.budgetAlertWarningPct = Math.trunc(input.budgetAlertWarningPct);
  }
  if (
    input.budgetAlertCriticalPct !== undefined &&
    Number.isFinite(input.budgetAlertCriticalPct)
  ) {
    out.budgetAlertCriticalPct = Math.trunc(input.budgetAlertCriticalPct);
  }
  if (input.whatsappAlertsEnabled !== undefined) {
    out.whatsappAlertsEnabled = Boolean(input.whatsappAlertsEnabled);
  }
  return out;
}

export function cleanChangePasswordPayload(
  input: ChangePasswordInput,
): Record<string, unknown> {
  return {
    currentPassword: input.currentPassword,
    newPassword: input.newPassword,
  };
}

export function cleanUpdateProfilePayload(
  input: UpdateProfileInput,
): Record<string, unknown> {
  return {
    displayName: input.displayName.trim(),
  };
}

export function cleanTagCreatePayload(
  input: CreateTagInput,
): Record<string, unknown> {
  const out: Record<string, unknown> = {
    name: input.name.trim(),
  };
  if (input.color) {
    out.color = input.color;
  }
  return out;
}

export function cleanTagUpdatePayload(
  input: UpdateTagInput,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (input.name !== undefined && input.name.trim()) {
    out.name = input.name.trim();
  }
  if (input.color) {
    out.color = input.color;
  }
  return out;
}
