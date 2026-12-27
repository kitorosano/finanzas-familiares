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
  holderUserId: string;
  openingBalance: string;
  openingBalanceDate: string;
  includeInNetWorth: boolean;
  isActive: boolean;
  creditLimit: string;
  statementClosingDay: string;
  paymentDueDay: string;
  paymentDueMonthOffset: string;
  notes: string;
}

const ACCOUNT_TYPE_SORT_ORDER: Record<AccountType, number> = {
  cash: 0,
  investment: 1,
  digital_wallet: 2,
  bank: 3,
  credit_card: 4,
  other: 5,
};

const CURRENCY_SORT_ORDER: Record<CurrencyCode, number> = {
  UYU: 0,
  USD: 1,
  ARS: 2,
  BRL: 3,
};

export function sortAccounts(accounts: Account[]): Account[] {
  return [...accounts].sort((a, b) => {
    // 1. Compartidas primero, luego individuales (agrupadas por titular)
    const aShared = a.holderUserId === null ? 0 : 1;
    const bShared = b.holderUserId === null ? 0 : 1;
    if (aShared !== bShared) return aShared - bShared;
    if (aShared === 1) {
      const holderCmp = (a.holderName ?? '').localeCompare(
        b.holderName ?? '',
        'es',
      );
      if (holderCmp !== 0) return holderCmp;
    }

    // 2. Tipo: efectivo - inversión - billetera - banco - tarjeta - otra
    const typeA = ACCOUNT_TYPE_SORT_ORDER[a.accountType] ?? 99;
    const typeB = ACCOUNT_TYPE_SORT_ORDER[b.accountType] ?? 99;
    if (typeA !== typeB) return typeA - typeB;

    // 3. Moneda: UYU - USD - ARS - BRL
    const curA = CURRENCY_SORT_ORDER[a.currencyCode] ?? 99;
    const curB = CURRENCY_SORT_ORDER[b.currencyCode] ?? 99;
    if (curA !== curB) return curA - curB;

    // 4. Incluidas en patrimonio primero
    const nwA = a.includeInNetWorth ? 0 : 1;
    const nwB = b.includeInNetWorth ? 0 : 1;
    if (nwA !== nwB) return nwA - nwB;

    // 5. Nombre A-Z
    return a.name.localeCompare(b.name, 'es');
  });
}

export function emptyAccountForm(): AccountFormState {
  return {
    name: '',
    accountType: 'bank',
    currencyCode: 'UYU',
    institution: '',
    holderUserId: '',
    openingBalance: '0',
    openingBalanceDate: formatDateInput(),
    includeInNetWorth: true,
    isActive: true,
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
    holderUserId: acc.holderUserId ?? '',
    openingBalance: Number.isFinite(Number(acc.openingBalance))
      ? String(Number(acc.openingBalance))
      : acc.openingBalance,
    openingBalanceDate: formatDateInput(acc.openingBalanceDate),
    includeInNetWorth: acc.includeInNetWorth,
    isActive: acc.isActive,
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

  let openingBalanceNum: number | undefined;
  if (form.openingBalance.trim() !== '') {
    const ob = parseDecimalNumber(form.openingBalance);
    if (ob === null) {
      return { error: 'El saldo inicial no es válido.' };
    }
    openingBalanceNum = ob;
  }

  if (isEditing) {
    const updatePayload: UpdateAccountInput = {
      name: trimmedName,
      institution: form.institution.trim() || null,
      holderUserId: form.holderUserId || null,
      includeInNetWorth: form.includeInNetWorth,
      isActive: form.isActive,
      notes: form.notes.trim() || null,
    };
    if (openingBalanceNum !== undefined) {
      updatePayload.openingBalance = openingBalanceNum;
    }
    if (form.openingBalanceDate.trim() !== '') {
      updatePayload.openingBalanceDate = form.openingBalanceDate.trim();
    }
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
    holderUserId: form.holderUserId || null,
    includeInNetWorth: form.includeInNetWorth,
  };
  const inst = form.institution.trim();
  if (inst) createPayload.institution = inst;

  if (openingBalanceNum !== undefined) {
    createPayload.openingBalance = openingBalanceNum;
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
