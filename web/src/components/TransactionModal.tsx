import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Clock,
  Loader2,
} from 'lucide-react';
import {
  api,
  ApiError,
  type Account,
  type Category,
  type CurrencyCode,
  type Transaction,
  type TransactionStatus,
  type TransactionType,
} from '../lib/api';
import { cn, formatDateInput } from '../lib/format';
import { DrawerModal } from './DrawerModal';

export interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  accounts: Account[];
  categories: Category[];
  baseCurrencyCode: CurrencyCode;
  initialTransaction?: Transaction | null;
  defaultType?: TransactionType;
  defaultAccountId?: string;
}

function parsePositiveNumber(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) return null;
  const num = Number(normalized);
  if (!Number.isFinite(num) || num <= 0) return null;
  return num;
}

function accountOptionLabel(acc: Account): string {
  const holder = acc.holderName ? ` (${acc.holderName})` : '';
  return `${acc.name}${holder} · ${acc.currencyCode}`;
}

export function TransactionModal({
  open,
  onClose,
  onSaved,
  accounts,
  categories,
  baseCurrencyCode,
  initialTransaction = null,
  defaultType = 'expense',
  defaultAccountId,
}: TransactionModalProps) {
  const isEditing = Boolean(initialTransaction);

  const [txType, setTxType] = useState<TransactionType>(defaultType);
  const [accountId, setAccountId] = useState('');
  const [transferAccountId, setTransferAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [amount, setAmount] = useState('');
  const [transferAmount, setTransferAmount] = useState('');
  const [transferAmountTouched, setTransferAmountTouched] = useState(false);
  const [exchangeRateToBase, setExchangeRateToBase] = useState('');
  const [transferExchangeRateToBase, setTransferExchangeRateToBase] =
    useState('');
  const [installmentsCount, setInstallmentsCount] = useState('1');
  const [occurredDate, setOccurredDate] = useState(formatDateInput());
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<TransactionStatus>('posted');
  const [showNotes, setShowNotes] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectableAccounts = useMemo(() => {
    const active = accounts.filter((a) => a.isActive);
    if (
      initialTransaction &&
      !active.some((a) => a.id === initialTransaction.accountId)
    ) {
      const existing = accounts.find(
        (a) => a.id === initialTransaction.accountId,
      );
      if (existing) active.push(existing);
    }
    if (
      initialTransaction?.transferAccountId &&
      !active.some((a) => a.id === initialTransaction.transferAccountId)
    ) {
      const existingDest = accounts.find(
        (a) => a.id === initialTransaction.transferAccountId,
      );
      if (existingDest) active.push(existingDest);
    }
    return active;
  }, [accounts, initialTransaction]);

  const filteredCategories = useMemo(() => {
    if (txType === 'transfer') return [];
    const active = categories.filter(
      (c) => c.categoryType === txType && c.isActive,
    );
    if (
      initialTransaction?.categoryId &&
      !active.some((c) => c.id === initialTransaction.categoryId)
    ) {
      const existing = categories.find(
        (c) => c.id === initialTransaction.categoryId,
      );
      if (existing) active.push(existing);
    }
    return active;
  }, [categories, txType, initialTransaction]);

  const selectedAccount = useMemo(
    () => selectableAccounts.find((a) => a.id === accountId) ?? null,
    [selectableAccounts, accountId],
  );

  const destinationAccounts = useMemo(
    () => selectableAccounts.filter((a) => a.id !== accountId),
    [selectableAccounts, accountId],
  );

  const selectedDestAccount = useMemo(
    () => destinationAccounts.find((a) => a.id === transferAccountId) ?? null,
    [destinationAccounts, transferAccountId],
  );

  const showSourceFx = Boolean(
    selectedAccount && selectedAccount.currencyCode !== baseCurrencyCode,
  );
  const showDestFx = Boolean(
    txType === 'transfer' &&
      selectedDestAccount &&
      selectedDestAccount.currencyCode !== baseCurrencyCode,
  );
  const isSameCurrencyTransfer = Boolean(
    selectedAccount &&
      selectedDestAccount &&
      selectedAccount.currencyCode === selectedDestAccount.currencyCode,
  );
  const showInstallments = Boolean(
    !isEditing &&
      txType === 'expense' &&
      selectedAccount?.accountType === 'credit_card',
  );

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSubmitting(false);

    if (initialTransaction) {
      setTxType(initialTransaction.transactionType);
      setAccountId(initialTransaction.accountId);
      setTransferAccountId(initialTransaction.transferAccountId ?? '');
      setCategoryId(initialTransaction.categoryId ?? '');
      setAmount(initialTransaction.amount);
      setTransferAmount(initialTransaction.transferAmount ?? '');
      setTransferAmountTouched(true);
      setExchangeRateToBase(
        initialTransaction.currencyCode !== baseCurrencyCode
          ? initialTransaction.exchangeRateToBase
          : '',
      );
      setTransferExchangeRateToBase(
        initialTransaction.transferCurrencyCode &&
          initialTransaction.transferCurrencyCode !== baseCurrencyCode
          ? (initialTransaction.transferExchangeRateToBase ?? '')
          : '',
      );
      setInstallmentsCount(String(initialTransaction.installmentsCount ?? 1));
      setOccurredDate(formatDateInput(initialTransaction.occurredAt));
      setDescription(initialTransaction.description ?? '');
      setNotes(initialTransaction.notes ?? '');
      setShowNotes(Boolean(initialTransaction.notes));
      setStatus(
        initialTransaction.status === 'pending' ? 'pending' : 'posted',
      );
      return;
    }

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
        : (categories.find(
            (c) => c.categoryType === defaultType && c.isActive,
          )?.id ?? '');

    setTxType(defaultType);
    setAccountId(firstActiveAccount);
    setTransferAccountId(secondActiveAccount);
    setCategoryId(firstCat);
    setAmount('');
    setTransferAmount('');
    setTransferAmountTouched(false);
    setExchangeRateToBase('');
    setTransferExchangeRateToBase('');
    setInstallmentsCount('1');
    setOccurredDate(formatDateInput());
    setDescription('');
    setNotes('');
    setShowNotes(false);
    setStatus('posted');
  }, [open, initialTransaction, defaultType, defaultAccountId, accounts, categories, baseCurrencyCode]);

  const handleTypeChange = (nextType: TransactionType) => {
    if (isEditing) return;
    setTxType(nextType);
    setError(null);
    if (nextType === 'transfer') {
      if (!transferAccountId || transferAccountId === accountId) {
        const nextDest = selectableAccounts.find((a) => a.id !== accountId);
        setTransferAccountId(nextDest?.id ?? '');
      }
      if (!transferAmountTouched) {
        setTransferAmount(amount);
      }
    } else {
      const nextCat = categories.find(
        (c) => c.categoryType === nextType && c.isActive,
      );
      setCategoryId(nextCat?.id ?? '');
    }
  };

  const handleAmountChange = (value: string) => {
    setAmount(value);
    if (
      txType === 'transfer' &&
      !transferAmountTouched &&
      (!selectedDestAccount || isSameCurrencyTransfer)
    ) {
      setTransferAmount(value);
    }
  };

  const handleAccountChange = (nextId: string) => {
    setAccountId(nextId);
    if (txType === 'transfer' && transferAccountId === nextId) {
      const alt = selectableAccounts.find((a) => a.id !== nextId);
      setTransferAccountId(alt?.id ?? '');
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    const numericAmount = parsePositiveNumber(amount);
    if (!numericAmount) {
      setError('Ingresá un monto válido mayor a cero.');
      return;
    }
    if (!accountId) {
      setError('Seleccioná una cuenta.');
      return;
    }

    const parsedSourceFx = showSourceFx
      ? parsePositiveNumber(exchangeRateToBase)
      : undefined;
    if (showSourceFx && exchangeRateToBase.trim() !== '' && !parsedSourceFx) {
      setError('El tipo de cambio debe ser mayor a cero.');
      return;
    }

    setSubmitting(true);
    try {
      const cleanDate = occurredDate.trim() || undefined;
      const cleanDescription = description.trim() || undefined;
      const cleanNotes = notes.trim() || undefined;

      if (isEditing && initialTransaction) {
        const originalDate = formatDateInput(initialTransaction.occurredAt);
        const dateToSend =
          cleanDate && cleanDate !== originalDate ? cleanDate : undefined;

        if (txType === 'transfer') {
          if (!transferAccountId || transferAccountId === accountId) {
            setError('Seleccioná una cuenta de destino diferente.');
            setSubmitting(false);
            return;
          }
          const numericTransferAmount = parsePositiveNumber(transferAmount);
          if (!numericTransferAmount) {
            setError('Ingresá un monto de destino válido.');
            setSubmitting(false);
            return;
          }
          const parsedDestFx = showDestFx
            ? parsePositiveNumber(transferExchangeRateToBase)
            : undefined;
          if (
            showDestFx &&
            transferExchangeRateToBase.trim() !== '' &&
            !parsedDestFx
          ) {
            setError('El tipo de cambio de destino debe ser mayor a cero.');
            setSubmitting(false);
            return;
          }

          await api.updateTransaction(initialTransaction.id, {
            accountId,
            transferAccountId,
            amount: numericAmount,
            transferAmount: numericTransferAmount,
            ...(dateToSend ? { occurredAt: dateToSend } : {}),
            description: cleanDescription ?? null,
            notes: cleanNotes ?? null,
            status,
            ...(parsedSourceFx ? { exchangeRateToBase: parsedSourceFx } : {}),
            ...(parsedDestFx
              ? { transferExchangeRateToBase: parsedDestFx }
              : {}),
          });
        } else {
          if (!categoryId) {
            setError('Seleccioná una categoría.');
            setSubmitting(false);
            return;
          }

          await api.updateTransaction(initialTransaction.id, {
            accountId,
            categoryId,
            amount: numericAmount,
            ...(dateToSend ? { occurredAt: dateToSend } : {}),
            description: cleanDescription ?? null,
            notes: cleanNotes ?? null,
            status,
            ...(parsedSourceFx ? { exchangeRateToBase: parsedSourceFx } : {}),
          });
        }
      } else if (txType === 'transfer') {
        if (!transferAccountId || transferAccountId === accountId) {
          setError('Seleccioná una cuenta de destino diferente.');
          setSubmitting(false);
          return;
        }
        const numericTransferAmount = parsePositiveNumber(
          transferAmount || (isSameCurrencyTransfer ? amount : ''),
        );
        if (!numericTransferAmount) {
          setError('Ingresá un monto de destino válido.');
          setSubmitting(false);
          return;
        }
        const parsedDestFx = showDestFx
          ? parsePositiveNumber(transferExchangeRateToBase)
          : undefined;
        if (
          showDestFx &&
          transferExchangeRateToBase.trim() !== '' &&
          !parsedDestFx
        ) {
          setError('El tipo de cambio de destino debe ser mayor a cero.');
          setSubmitting(false);
          return;
        }

        await api.createTransaction({
          transactionType: 'transfer',
          accountId,
          transferAccountId,
          amount: numericAmount,
          transferAmount: numericTransferAmount,
          status,
          ...(cleanDate ? { occurredAt: cleanDate } : {}),
          ...(cleanDescription ? { description: cleanDescription } : {}),
          ...(cleanNotes ? { notes: cleanNotes } : {}),
          ...(parsedSourceFx ? { exchangeRateToBase: parsedSourceFx } : {}),
          ...(parsedDestFx
            ? { transferExchangeRateToBase: parsedDestFx }
            : {}),
        });
      } else {
        if (!categoryId) {
          setError('Seleccioná una categoría.');
          setSubmitting(false);
          return;
        }
        let parsedInstallments: number | undefined;
        if (showInstallments) {
          const n = Number(installmentsCount);
          if (!Number.isInteger(n) || n < 1 || n > 240) {
            setError('Las cuotas deben estar entre 1 y 240.');
            setSubmitting(false);
            return;
          }
          parsedInstallments = n;
        }

        await api.createTransaction({
          transactionType: txType,
          accountId,
          categoryId,
          amount: numericAmount,
          status,
          ...(cleanDate ? { occurredAt: cleanDate } : {}),
          ...(cleanDescription ? { description: cleanDescription } : {}),
          ...(cleanNotes ? { notes: cleanNotes } : {}),
          ...(parsedSourceFx ? { exchangeRateToBase: parsedSourceFx } : {}),
          ...(parsedInstallments !== undefined
            ? { installmentsCount: parsedInstallments }
            : {}),
        });
      }

      onSaved();
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('No se pudo guardar el movimiento.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'block w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2.5 text-sm text-gray-900 focus:border-blue-500 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400';

  const labelClass =
    'mb-1 block text-xs font-medium text-gray-600 dark:text-gray-300';

  return (
    <DrawerModal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Editar movimiento' : 'Nuevo movimiento'}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-700/70">
          {(
            [
              {
                id: 'expense' as const,
                label: 'Gasto',
                icon: ArrowUpRight,
                active:
                  'bg-rose-600 text-white shadow-sm',
              },
              {
                id: 'income' as const,
                label: 'Ingreso',
                icon: ArrowDownLeft,
                active:
                  'bg-emerald-600 text-white shadow-sm',
              },
              {
                id: 'transfer' as const,
                label: 'Transf.',
                icon: ArrowLeftRight,
                active:
                  'bg-blue-600 text-white shadow-sm',
              },
            ]
          ).map((item) => {
            const Icon = item.icon;
            const active = txType === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={isEditing && !active}
                onClick={() => handleTypeChange(item.id)}
                className={cn(
                  'flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-colors',
                  active
                    ? item.active
                    : 'text-gray-600 hover:text-gray-900 disabled:opacity-40 dark:text-gray-300 dark:hover:text-white',
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="tx-amount" className={labelClass}>
              Monto {selectedAccount ? `(${selectedAccount.currencyCode})` : ''}
            </label>
            <input
              id="tx-amount"
              type="text"
              inputMode="decimal"
              required
              autoFocus={!isEditing}
              placeholder="0.00"
              value={amount}
              onChange={(e) => handleAmountChange(e.target.value)}
              className={cn(inputClass, 'text-base font-semibold tabular-nums')}
            />
          </div>

          <div>
            <label htmlFor="tx-date" className={labelClass}>
              Fecha
            </label>
            <input
              id="tx-date"
              type="date"
              required
              value={occurredDate}
              onChange={(e) => setOccurredDate(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label htmlFor="tx-account" className={labelClass}>
            {txType === 'transfer' ? 'Cuenta origen' : 'Cuenta'}
          </label>
          <select
            id="tx-account"
            required
            value={accountId}
            onChange={(e) => handleAccountChange(e.target.value)}
            className={inputClass}
          >
            <option value="">Seleccionar...</option>
            {selectableAccounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {accountOptionLabel(acc)}
              </option>
            ))}
          </select>
        </div>

        {txType === 'transfer' ? (
          <>
            <div>
              <label htmlFor="tx-dest-account" className={labelClass}>
                Cuenta destino
              </label>
              <select
                id="tx-dest-account"
                required
                value={transferAccountId}
                onChange={(e) => setTransferAccountId(e.target.value)}
                className={inputClass}
              >
                <option value="">Seleccionar...</option>
                {destinationAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {accountOptionLabel(acc)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="tx-transfer-amount" className={labelClass}>
                Monto destino{' '}
                {selectedDestAccount
                  ? `(${selectedDestAccount.currencyCode})`
                  : ''}
              </label>
              <input
                id="tx-transfer-amount"
                type="text"
                inputMode="decimal"
                required
                placeholder="0.00"
                value={transferAmount}
                onChange={(e) => {
                  setTransferAmountTouched(true);
                  setTransferAmount(e.target.value);
                }}
                className={cn(inputClass, 'tabular-nums')}
              />
            </div>
          </>
        ) : (
          <div>
            <label htmlFor="tx-category" className={labelClass}>
              Categoría
            </label>
            <select
              id="tx-category"
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className={inputClass}
            >
              <option value="">Seleccionar...</option>
              {filteredCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.parentName ? `${cat.parentName} › ${cat.name}` : cat.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {(showSourceFx || showDestFx || showInstallments) && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {showSourceFx && (
              <div>
                <label htmlFor="tx-fx" className={labelClass}>
                  TC a {baseCurrencyCode} (opcional)
                </label>
                <input
                  id="tx-fx"
                  type="text"
                  inputMode="decimal"
                  placeholder="Automático"
                  value={exchangeRateToBase}
                  onChange={(e) => setExchangeRateToBase(e.target.value)}
                  className={cn(inputClass, 'tabular-nums')}
                />
              </div>
            )}

            {showDestFx && (
              <div>
                <label htmlFor="tx-dest-fx" className={labelClass}>
                  TC destino a {baseCurrencyCode} (opcional)
                </label>
                <input
                  id="tx-dest-fx"
                  type="text"
                  inputMode="decimal"
                  placeholder="Automático"
                  value={transferExchangeRateToBase}
                  onChange={(e) =>
                    setTransferExchangeRateToBase(e.target.value)
                  }
                  className={cn(inputClass, 'tabular-nums')}
                />
              </div>
            )}

            {showInstallments && (
              <div>
                <label htmlFor="tx-installments" className={labelClass}>
                  Cuotas
                </label>
                <input
                  id="tx-installments"
                  type="number"
                  min={1}
                  max={240}
                  step={1}
                  value={installmentsCount}
                  onChange={(e) => setInstallmentsCount(e.target.value)}
                  className={cn(inputClass, 'tabular-nums')}
                />
              </div>
            )}
          </div>
        )}

        <div>
          <label htmlFor="tx-desc" className={labelClass}>
            Descripción
          </label>
          <input
            id="tx-desc"
            type="text"
            maxLength={1000}
            placeholder="Ej: Supermercado"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={inputClass}
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex rounded-lg border border-gray-200 bg-gray-50 p-0.5 dark:border-gray-600 dark:bg-gray-700/60">
            <button
              type="button"
              onClick={() => setStatus('posted')}
              className={cn(
                'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                status === 'posted'
                  ? 'bg-white text-emerald-700 shadow-sm dark:bg-gray-800 dark:text-emerald-400'
                  : 'text-gray-500 dark:text-gray-400',
              )}
            >
              <Check className="h-3.5 w-3.5" />
              Confirmado
            </button>
            <button
              type="button"
              onClick={() => setStatus('pending')}
              className={cn(
                'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                status === 'pending'
                  ? 'bg-white text-amber-700 shadow-sm dark:bg-gray-800 dark:text-amber-400'
                  : 'text-gray-500 dark:text-gray-400',
              )}
            >
              <Clock className="h-3.5 w-3.5" />
              Pendiente
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowNotes((v) => !v)}
            className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            {showNotes ? 'Ocultar nota' : '+ Nota'}
          </button>
        </div>

        {showNotes && (
          <div>
            <textarea
              id="tx-notes"
              rows={2}
              maxLength={5000}
              placeholder="Nota opcional..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={inputClass}
            />
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-900/30 dark:text-rose-300"
          >
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{isEditing ? 'Guardar' : 'Registrar'}</span>
          </button>
        </div>
      </form>
    </DrawerModal>
  );
}
