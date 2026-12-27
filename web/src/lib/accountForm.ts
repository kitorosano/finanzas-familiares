import type {
  Account,
  AccountType,
  CreateAccountInput,
  CurrencyCode,
  UpdateAccountInput,
} from '../types/models';
import { formatDateInput, parseDecimalNumber } from './format';

export interface AccountFormState {
  name: string;
  accountType: AccountType;
  currencyCode: CurrencyCode;
  institution: string;
  openingBalance: string;
  openingBalanceDate: string;
  includeInNetWorth: boolean;
  creditLimit: string;
  statementClosingDay: string;
  paymentDueDay: string;
  paymentDueMonthOffset: string;
  notes: string;
}

export function emptyAccountForm(): AccountFormState {
  return {
    name: '',
    accountType: 'bank',
    currencyCode: 'UYU',
    institution: '',
    openingBalance: '0',
    openingBalanceDate: formatDateInput(),
    includeInNetWorth: true,
    creditLimit: '',
    statementClosingDay: '',
    paymentDueDay: '',
    paymentDueMonthOffset: '1',
    notes: '',
  };
}

export function accountToForm(acc: Account): AccountFormState {
  return {
    name: acc.name,
    accountType: acc.accountType,
    currencyCode: acc.currencyCode,
    institution: acc.institution ?? '',
    openingBalance: acc.openingBalance,
    openingBalanceDate: formatDateInput(acc.openingBalanceDate),
    includeInNetWorth: acc.includeInNetWorth,
    creditLimit: acc.creditLimit ?? '',
    statementClosingDay:
      acc.statementClosingDay !== null ? String(acc.statementClosingDay) : '',
    paymentDueDay: acc.paymentDueDay !== null ? String(acc.paymentDueDay) : '',
    paymentDueMonthOffset:
      acc.paymentDueMonthOffset !== null
        ? String(acc.paymentDueMonthOffset)
        : '',
    notes: acc.notes ?? '',
  };
}

export type BuildAccountPayloadResult =
  | { error: string }
  | { createPayload: CreateAccountInput }
  | { updatePayload: UpdateAccountInput };

export function buildAccountPayload(
  form: AccountFormState,
  isEditing: boolean,
): BuildAccountPayloadResult {
  const trimmedName = form.name.trim();
  if (!trimmedName) {
    return { error: 'El nombre es obligatorio.' };
  }

  const isCreditCard = form.accountType === 'credit_card';

  let creditLimitNum: number | undefined;
  if (isCreditCard && form.creditLimit.trim() !== '') {
    const parsedLimit = parseDecimalNumber(form.creditLimit);
    if (parsedLimit === null || parsedLimit < 0) {
      return { error: 'El límite debe ser un número válido >= 0.' };
    }
    creditLimitNum = parsedLimit;
  }

  let closingDayNum: number | undefined;
  if (isCreditCard && form.statementClosingDay.trim() !== '') {
    closingDayNum = Number(form.statementClosingDay);
    if (
      !Number.isInteger(closingDayNum) ||
      closingDayNum < 1 ||
      closingDayNum > 31
    ) {
      return { error: 'El día de cierre debe estar entre 1 y 31.' };
    }
  }

  let dueDayNum: number | undefined;
  if (isCreditCard && form.paymentDueDay.trim() !== '') {
    dueDayNum = Number(form.paymentDueDay);
    if (!Number.isInteger(dueDayNum) || dueDayNum < 1 || dueDayNum > 31) {
      return { error: 'El día de vencimiento debe estar entre 1 y 31.' };
    }
  }

  let dueOffsetNum: number | undefined;
  if (isCreditCard && form.paymentDueMonthOffset.trim() !== '') {
    dueOffsetNum = Number(form.paymentDueMonthOffset);
    if (!Number.isInteger(dueOffsetNum) || dueOffsetNum < 0 || dueOffsetNum > 2) {
      return { error: 'El desfasaje de vencimiento debe ser 0, 1 o 2.' };
    }
  }

  if (isEditing) {
    const updatePayload: UpdateAccountInput = {
      name: trimmedName,
      institution: form.institution.trim() || null,
      includeInNetWorth: form.includeInNetWorth,
      notes: form.notes.trim() || null,
    };
    if (isCreditCard) {
      updatePayload.creditLimit =
        form.creditLimit.trim() === '' ? null : creditLimitNum;
      updatePayload.statementClosingDay =
        form.statementClosingDay.trim() === '' ? null : closingDayNum;
      updatePayload.paymentDueDay =
        form.paymentDueDay.trim() === '' ? null : dueDayNum;
      updatePayload.paymentDueMonthOffset =
        form.paymentDueMonthOffset.trim() === '' ? null : dueOffsetNum;
    }
    return { updatePayload };
  }

  const createPayload: CreateAccountInput = {
    name: trimmedName,
    accountType: form.accountType,
    currencyCode: form.currencyCode,
    includeInNetWorth: form.includeInNetWorth,
  };
  const inst = form.institution.trim();
  if (inst) createPayload.institution = inst;

  if (form.openingBalance.trim() !== '') {
    const ob = parseDecimalNumber(form.openingBalance);
    if (ob === null) {
      return { error: 'El saldo inicial no es válido.' };
    }
    createPayload.openingBalance = ob;
  }
  if (form.openingBalanceDate.trim() !== '') {
    createPayload.openingBalanceDate = form.openingBalanceDate.trim();
  }
  const notes = form.notes.trim();
  if (notes) createPayload.notes = notes;

  if (isCreditCard) {
    if (creditLimitNum !== undefined) createPayload.creditLimit = creditLimitNum;
    if (closingDayNum !== undefined)
      createPayload.statementClosingDay = closingDayNum;
    if (dueDayNum !== undefined) createPayload.paymentDueDay = dueDayNum;
    if (dueOffsetNum !== undefined)
      createPayload.paymentDueMonthOffset = dueOffsetNum;
  }

  return { createPayload };
}
