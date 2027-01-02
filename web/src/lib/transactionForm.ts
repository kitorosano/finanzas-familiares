import type {
  Account,
  Category,
  CreateTransactionInput,
  CurrencyCode,
  Transaction,
  TransactionStatus,
  TransactionType,
  UpdateTransactionInput,
} from '../types/models';
import { formatDateInput, parsePositiveNumber } from './format';

export interface TransactionFormState {
  txType: TransactionType;
  accountId: string;
  transferAccountId: string;
  categoryId: string;
  amount: string;
  transferAmount: string;
  transferAmountTouched: boolean;
  exchangeRateToBase: string;
  transferExchangeRateToBase: string;
  installmentsCount: string;
  occurredDate: string;
  description: string;
  notes: string;
  tagIds: string[];
  status: TransactionStatus;
  showNotes: boolean;
}

export function emptyTransactionForm(params: {
  accounts: Account[];
  categories: Category[];
  defaultType: TransactionType;
  defaultAccountId?: string;
}): TransactionFormState {
  const { accounts, categories, defaultType, defaultAccountId } = params;
  const firstActiveAccount =
    (defaultAccountId &&
      accounts.find((a) => a.id === defaultAccountId && a.isActive)?.id) ||
    accounts.find((a) => a.isActive)?.id ||
    '';
  const secondActiveAccount =
    accounts.find((a) => a.isActive && a.id !== firstActiveAccount)?.id || '';
  const firstCat =
    defaultType === 'transfer'
      ? ''
      : (categories.find((c) => c.categoryType === defaultType && c.isActive)
          ?.id ?? '');

  return {
    txType: defaultType,
    accountId: firstActiveAccount,
    transferAccountId: secondActiveAccount,
    categoryId: firstCat,
    amount: '',
    transferAmount: '',
    transferAmountTouched: false,
    exchangeRateToBase: '',
    transferExchangeRateToBase: '',
    installmentsCount: '1',
    occurredDate: formatDateInput(),
    description: '',
    notes: '',
    tagIds: [],
    status: 'posted',
    showNotes: false,
  };
}

export function transactionToForm(
  tx: Transaction,
  baseCurrencyCode: CurrencyCode,
): TransactionFormState {
  return {
    txType: tx.transactionType,
    accountId: tx.accountId,
    transferAccountId: tx.transferAccountId ?? '',
    categoryId: tx.categoryId ?? '',
    amount: tx.amount,
    transferAmount: tx.transferAmount ?? '',
    transferAmountTouched: true,
    exchangeRateToBase:
      tx.currencyCode !== baseCurrencyCode ? tx.exchangeRateToBase : '',
    transferExchangeRateToBase:
      tx.transferCurrencyCode && tx.transferCurrencyCode !== baseCurrencyCode
        ? (tx.transferExchangeRateToBase ?? '')
        : '',
    installmentsCount: String(tx.installmentsCount ?? 1),
    occurredDate: formatDateInput(tx.occurredAt),
    description: tx.description ?? '',
    notes: tx.notes ?? '',
    tagIds: tx.tags?.map((t) => t.id) ?? [],
    status: tx.status === 'pending' ? 'pending' : 'posted',
    showNotes: Boolean(tx.notes),
  };
}

export type BuildTransactionPayloadResult =
  | { error: string }
  | { createPayload: CreateTransactionInput }
  | { updatePayload: UpdateTransactionInput };

export function buildTransactionPayload(params: {
  form: TransactionFormState;
  initialTransaction: Transaction | null;
  showSourceFx: boolean;
  showDestFx: boolean;
  isSameCurrencyTransfer: boolean;
  showInstallments: boolean;
}): BuildTransactionPayloadResult {
  const {
    form,
    initialTransaction,
    showSourceFx,
    showDestFx,
    isSameCurrencyTransfer,
    showInstallments,
  } = params;
  const isEditing = Boolean(initialTransaction);

  const cleanDate = form.occurredDate.trim() || undefined;
  const cleanDescription = form.description.trim() || undefined;
  const cleanNotes = form.notes.trim() || undefined;

  if (isEditing && initialTransaction?.creditCardPurchaseId) {
    if (!form.categoryId) {
      return { error: 'Seleccioná una categoría.' };
    }
    const numericAmount = parsePositiveNumber(form.amount);
    if (!numericAmount) {
      return { error: 'Ingresá un monto válido mayor a cero.' };
    }
    const parsedInstallments = Number(form.installmentsCount);
    if (
      !Number.isInteger(parsedInstallments) ||
      parsedInstallments < 1 ||
      parsedInstallments > 240
    ) {
      return { error: 'Las cuotas deben estar entre 1 y 240.' };
    }
    const parsedSourceFx = showSourceFx
      ? parsePositiveNumber(form.exchangeRateToBase)
      : undefined;
    if (showSourceFx && form.exchangeRateToBase.trim() !== '' && !parsedSourceFx) {
      return { error: 'El tipo de cambio debe ser mayor a cero.' };
    }

    const amountChanged =
      Math.abs(numericAmount - Number(initialTransaction.amount)) > 1e-9;
    const originalDate = formatDateInput(initialTransaction.occurredAt);
    const dateToSend =
      cleanDate && cleanDate !== originalDate ? cleanDate : undefined;
    const originalInstallments = initialTransaction.installmentsCount ?? 1;
    const installmentsChanged = parsedInstallments !== originalInstallments;
    const fxChanged = Boolean(
      parsedSourceFx &&
        Math.abs(parsedSourceFx - Number(initialTransaction.exchangeRateToBase)) >
          1e-9,
    );

    return {
      updatePayload: {
        categoryId: form.categoryId,
        description: cleanDescription ?? null,
        notes: cleanNotes ?? null,
        tagIds: form.tagIds,
        ...(amountChanged ? { amount: numericAmount } : {}),
        ...(dateToSend ? { occurredAt: dateToSend } : {}),
        ...(installmentsChanged ? { installmentsCount: parsedInstallments } : {}),
        ...(fxChanged && parsedSourceFx
          ? { exchangeRateToBase: parsedSourceFx }
          : {}),
      },
    };
  }

  const numericAmount = parsePositiveNumber(form.amount);
  if (!numericAmount) {
    return { error: 'Ingresá un monto válido mayor a cero.' };
  }
  if (!form.accountId) {
    return { error: 'Seleccioná una cuenta.' };
  }

  const parsedSourceFx = showSourceFx
    ? parsePositiveNumber(form.exchangeRateToBase)
    : undefined;
  if (showSourceFx && form.exchangeRateToBase.trim() !== '' && !parsedSourceFx) {
    return { error: 'El tipo de cambio debe ser mayor a cero.' };
  }

  if (isEditing && initialTransaction) {
    const originalDate = formatDateInput(initialTransaction.occurredAt);
    const dateToSend =
      cleanDate && cleanDate !== originalDate ? cleanDate : undefined;

    if (initialTransaction.accountType === 'credit_card') {
      const originalStatus =
        initialTransaction.status === 'pending' ? 'pending' : 'posted';
      const originalDesc = initialTransaction.description?.trim() || null;
      const originalNotes = initialTransaction.notes?.trim() || null;
      const sameTransferFields =
        form.txType !== 'transfer' ||
        (form.transferAccountId ===
          (initialTransaction.transferAccountId ?? '') &&
          (isSameCurrencyTransfer
            ? numericAmount
            : parsePositiveNumber(form.transferAmount)) ===
            Number(initialTransaction.transferAmount));
      const onlyTagsChanged =
        form.accountId === initialTransaction.accountId &&
        (form.categoryId || null) === (initialTransaction.categoryId ?? null) &&
        numericAmount === Number(initialTransaction.amount) &&
        !dateToSend &&
        (cleanDescription ?? null) === originalDesc &&
        (cleanNotes ?? null) === originalNotes &&
        form.status === originalStatus &&
        sameTransferFields &&
        (!parsedSourceFx ||
          parsedSourceFx === Number(initialTransaction.exchangeRateToBase));

      if (onlyTagsChanged) {
        return {
          updatePayload: {
            tagIds: form.tagIds,
          },
        };
      }
    }

    if (form.txType === 'transfer') {
      if (
        !form.transferAccountId ||
        form.transferAccountId === form.accountId
      ) {
        return { error: 'Seleccioná una cuenta de destino diferente.' };
      }
      const numericTransferAmount = isSameCurrencyTransfer
        ? numericAmount
        : parsePositiveNumber(form.transferAmount);
      if (!numericTransferAmount) {
        return { error: 'Ingresá un monto de destino válido.' };
      }
      const parsedDestFx = showDestFx
        ? parsePositiveNumber(form.transferExchangeRateToBase)
        : undefined;
      if (
        showDestFx &&
        form.transferExchangeRateToBase.trim() !== '' &&
        !parsedDestFx
      ) {
        return { error: 'El tipo de cambio de destino debe ser mayor a cero.' };
      }

      return {
        updatePayload: {
          accountId: form.accountId,
          transferAccountId: form.transferAccountId,
          amount: numericAmount,
          transferAmount: numericTransferAmount,
          ...(dateToSend ? { occurredAt: dateToSend } : {}),
          description: cleanDescription ?? null,
          notes: cleanNotes ?? null,
          tagIds: form.tagIds,
          status: form.status,
          ...(parsedSourceFx ? { exchangeRateToBase: parsedSourceFx } : {}),
          ...(parsedDestFx
            ? { transferExchangeRateToBase: parsedDestFx }
            : {}),
        },
      };
    }

    if (!form.categoryId) {
      return { error: 'Seleccioná una categoría.' };
    }

    return {
      updatePayload: {
        accountId: form.accountId,
        categoryId: form.categoryId,
        amount: numericAmount,
        ...(dateToSend ? { occurredAt: dateToSend } : {}),
        description: cleanDescription ?? null,
        notes: cleanNotes ?? null,
        tagIds: form.tagIds,
        status: form.status,
        ...(parsedSourceFx ? { exchangeRateToBase: parsedSourceFx } : {}),
      },
    };
  }

  if (form.txType === 'transfer') {
    if (!form.transferAccountId || form.transferAccountId === form.accountId) {
      return { error: 'Seleccioná una cuenta de destino diferente.' };
    }
    const numericTransferAmount = isSameCurrencyTransfer
      ? numericAmount
      : parsePositiveNumber(form.transferAmount);
    if (!numericTransferAmount) {
      return { error: 'Ingresá un monto de destino válido.' };
    }
    const parsedDestFx = showDestFx
      ? parsePositiveNumber(form.transferExchangeRateToBase)
      : undefined;
    if (
      showDestFx &&
      form.transferExchangeRateToBase.trim() !== '' &&
      !parsedDestFx
    ) {
      return { error: 'El tipo de cambio de destino debe ser mayor a cero.' };
    }

    return {
      createPayload: {
        transactionType: 'transfer',
        accountId: form.accountId,
        transferAccountId: form.transferAccountId,
        amount: numericAmount,
        transferAmount: numericTransferAmount,
        status: form.status,
        ...(cleanDate ? { occurredAt: cleanDate } : {}),
        ...(cleanDescription ? { description: cleanDescription } : {}),
        ...(cleanNotes ? { notes: cleanNotes } : {}),
        ...(form.tagIds.length > 0 ? { tagIds: form.tagIds } : {}),
        ...(parsedSourceFx ? { exchangeRateToBase: parsedSourceFx } : {}),
        ...(parsedDestFx ? { transferExchangeRateToBase: parsedDestFx } : {}),
      },
    };
  }

  if (!form.categoryId) {
    return { error: 'Seleccioná una categoría.' };
  }
  let parsedInstallments: number | undefined;
  if (showInstallments) {
    const n = Number(form.installmentsCount);
    if (!Number.isInteger(n) || n < 1 || n > 240) {
      return { error: 'Las cuotas deben estar entre 1 y 240.' };
    }
    parsedInstallments = n;
  }

  return {
    createPayload: {
      transactionType: form.txType,
      accountId: form.accountId,
      categoryId: form.categoryId,
      amount: numericAmount,
      status: form.status,
      ...(cleanDate ? { occurredAt: cleanDate } : {}),
      ...(cleanDescription ? { description: cleanDescription } : {}),
      ...(cleanNotes ? { notes: cleanNotes } : {}),
      ...(form.tagIds.length > 0 ? { tagIds: form.tagIds } : {}),
      ...(parsedSourceFx ? { exchangeRateToBase: parsedSourceFx } : {}),
      ...(parsedInstallments !== undefined
        ? { installmentsCount: parsedInstallments }
        : {}),
    },
  };
}
