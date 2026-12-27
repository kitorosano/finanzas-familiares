import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Clock,
  Loader2,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { accountOptionLabel, cn } from '../lib/format';
import {
  buildTransactionPayload,
  emptyTransactionForm,
  transactionToForm,
  type TransactionFormState,
} from '../lib/transactionForm';
import type {
  Account,
  Category,
  CurrencyCode,
  Transaction,
  TransactionType,
} from '../types/models';
import { DrawerModal } from './DrawerModal';
import { ErrorAlert } from './ui/ErrorAlert';
import { FormField, inputClass } from './ui/FormFields';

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

const TX_TYPE_TABS = [
  { id: 'expense' as const, label: 'Gasto', icon: ArrowUpRight, active: 'bg-rose-600 text-white shadow-sm' },
  { id: 'income' as const, label: 'Ingreso', icon: ArrowDownLeft, active: 'bg-emerald-600 text-white shadow-sm' },
  { id: 'transfer' as const, label: 'Transferencia', icon: ArrowLeftRight, active: 'bg-blue-600 text-white shadow-sm' },
];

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

  const [form, setForm] = useState<TransactionFormState>(() =>
    emptyTransactionForm({ accounts, categories, defaultType, defaultAccountId }),
  );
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
    if (form.txType === 'transfer') return [];
    const active = categories.filter(
      (c) => c.categoryType === form.txType && c.isActive,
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
  }, [categories, form.txType, initialTransaction]);

  const selectedAccount = useMemo(
    () => selectableAccounts.find((a) => a.id === form.accountId) ?? null,
    [selectableAccounts, form.accountId],
  );

  const destinationAccounts = useMemo(
    () => selectableAccounts.filter((a) => a.id !== form.accountId),
    [selectableAccounts, form.accountId],
  );

  const selectedDestAccount = useMemo(
    () =>
      destinationAccounts.find((a) => a.id === form.transferAccountId) ?? null,
    [destinationAccounts, form.transferAccountId],
  );

  const showSourceFx = Boolean(
    selectedAccount && selectedAccount.currencyCode !== baseCurrencyCode,
  );
  const showDestFx = Boolean(
    form.txType === 'transfer' &&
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
      form.txType === 'expense' &&
      selectedAccount?.accountType === 'credit_card',
  );

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSubmitting(false);
    setForm(
      initialTransaction
        ? transactionToForm(initialTransaction, baseCurrencyCode)
        : emptyTransactionForm({
            accounts,
            categories,
            defaultType,
            defaultAccountId,
          }),
    );
  }, [
    open,
    initialTransaction,
    defaultType,
    defaultAccountId,
    accounts,
    categories,
    baseCurrencyCode,
  ]);

  const handleTypeChange = (nextType: TransactionType) => {
    if (isEditing) return;
    setError(null);
    setForm((prev) => {
      if (nextType === 'transfer') {
        const destId =
          prev.transferAccountId && prev.transferAccountId !== prev.accountId
            ? prev.transferAccountId
            : (selectableAccounts.find((a) => a.id !== prev.accountId)?.id ??
              '');
        return {
          ...prev,
          txType: nextType,
          transferAccountId: destId,
          transferAmount: prev.transferAmountTouched
            ? prev.transferAmount
            : prev.amount,
        };
      }
      const nextCat = categories.find(
        (c) => c.categoryType === nextType && c.isActive,
      );
      return {
        ...prev,
        txType: nextType,
        categoryId: nextCat?.id ?? '',
      };
    });
  };

  const handleAmountChange = (value: string) => {
    setForm((prev) => ({
      ...prev,
      amount: value,
      transferAmount:
        prev.txType === 'transfer' &&
        !prev.transferAmountTouched &&
        (!selectedDestAccount || isSameCurrencyTransfer)
          ? value
          : prev.transferAmount,
    }));
  };

  const handleAccountChange = (nextId: string) => {
    setForm((prev) => ({
      ...prev,
      accountId: nextId,
      transferAccountId:
        prev.txType === 'transfer' && prev.transferAccountId === nextId
          ? (selectableAccounts.find((a) => a.id !== nextId)?.id ?? '')
          : prev.transferAccountId,
    }));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    const built = buildTransactionPayload({
      form,
      initialTransaction,
      showSourceFx,
      showDestFx,
      isSameCurrencyTransfer,
      showInstallments,
    });
    if ('error' in built) {
      setError(built.error);
      return;
    }

    setSubmitting(true);
    try {
      if (initialTransaction && 'updatePayload' in built) {
        await api.updateTransaction(initialTransaction.id, built.updatePayload);
      } else if ('createPayload' in built) {
        await api.createTransaction(built.createPayload);
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'No se pudo guardar el movimiento.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DrawerModal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Editar movimiento' : 'Nuevo movimiento'}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-700/70">
          {TX_TYPE_TABS.map((item) => {
            const Icon = item.icon;
            const active = form.txType === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={isEditing && !active}
                onClick={() => handleTypeChange(item.id)}
                className={cn(
                  'flex items-center justify-center gap-1 rounded-lg px-1.5 py-2 text-[11px] font-semibold transition-colors sm:gap-1.5 sm:px-2 sm:text-xs',
                  active
                    ? item.active
                    : 'text-gray-600 hover:text-gray-900 disabled:opacity-40 dark:text-gray-300 dark:hover:text-white',
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField
            htmlFor="tx-amount"
            label={`Monto${selectedAccount ? ` (${selectedAccount.currencyCode})` : ''}`}
          >
            <input
              id="tx-amount"
              type="text"
              inputMode="decimal"
              required
              autoFocus={!isEditing}
              placeholder="0.00"
              value={form.amount}
              onChange={(e) => handleAmountChange(e.target.value)}
              className={cn(inputClass, 'py-2.5 text-base font-semibold tabular-nums')}
            />
          </FormField>

          <FormField htmlFor="tx-date" label="Fecha">
            <input
              id="tx-date"
              type="date"
              required
              value={form.occurredDate}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, occurredDate: e.target.value }))
              }
              className={cn(inputClass, 'py-2.5')}
            />
          </FormField>
        </div>

        <FormField
          htmlFor="tx-account"
          label={form.txType === 'transfer' ? 'Cuenta origen' : 'Cuenta'}
        >
          <select
            id="tx-account"
            required
            value={form.accountId}
            onChange={(e) => handleAccountChange(e.target.value)}
            className={cn(inputClass, 'py-2.5')}
          >
            <option value="">Seleccionar...</option>
            {selectableAccounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {accountOptionLabel(acc)}
              </option>
            ))}
          </select>
        </FormField>

        {form.txType === 'transfer' ? (
          <>
            <FormField htmlFor="tx-dest-account" label="Cuenta destino">
              <select
                id="tx-dest-account"
                required
                value={form.transferAccountId}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    transferAccountId: e.target.value,
                  }))
                }
                className={cn(inputClass, 'py-2.5')}
              >
                <option value="">Seleccionar...</option>
                {destinationAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {accountOptionLabel(acc)}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              htmlFor="tx-transfer-amount"
              label={`Monto destino${selectedDestAccount ? ` (${selectedDestAccount.currencyCode})` : ''}`}
            >
              <input
                id="tx-transfer-amount"
                type="text"
                inputMode="decimal"
                required
                placeholder="0.00"
                value={form.transferAmount}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    transferAmountTouched: true,
                    transferAmount: e.target.value,
                  }))
                }
                className={cn(inputClass, 'py-2.5 tabular-nums')}
              />
            </FormField>
          </>
        ) : (
          <FormField htmlFor="tx-category" label="Categoría">
            <select
              id="tx-category"
              required
              value={form.categoryId}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, categoryId: e.target.value }))
              }
              className={cn(inputClass, 'py-2.5')}
            >
              <option value="">Seleccionar...</option>
              {filteredCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.parentName ? `${cat.parentName} › ${cat.name}` : cat.name}
                </option>
              ))}
            </select>
          </FormField>
        )}

        {(showSourceFx || showDestFx || showInstallments) && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {showSourceFx && (
              <FormField
                htmlFor="tx-fx"
                label={`TC a ${baseCurrencyCode} (opcional)`}
              >
                <input
                  id="tx-fx"
                  type="text"
                  inputMode="decimal"
                  placeholder="Automático"
                  value={form.exchangeRateToBase}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      exchangeRateToBase: e.target.value,
                    }))
                  }
                  className={cn(inputClass, 'py-2.5 tabular-nums')}
                />
              </FormField>
            )}

            {showDestFx && (
              <FormField
                htmlFor="tx-dest-fx"
                label={`TC destino a ${baseCurrencyCode} (opcional)`}
              >
                <input
                  id="tx-dest-fx"
                  type="text"
                  inputMode="decimal"
                  placeholder="Automático"
                  value={form.transferExchangeRateToBase}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      transferExchangeRateToBase: e.target.value,
                    }))
                  }
                  className={cn(inputClass, 'py-2.5 tabular-nums')}
                />
              </FormField>
            )}

            {showInstallments && (
              <FormField htmlFor="tx-installments" label="Cuotas">
                <input
                  id="tx-installments"
                  type="number"
                  min={1}
                  max={240}
                  step={1}
                  value={form.installmentsCount}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      installmentsCount: e.target.value,
                    }))
                  }
                  className={cn(inputClass, 'py-2.5 tabular-nums')}
                />
              </FormField>
            )}
          </div>
        )}

        <FormField htmlFor="tx-desc" label="Descripción">
          <input
            id="tx-desc"
            type="text"
            maxLength={1000}
            placeholder="Ej: Supermercado"
            value={form.description}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, description: e.target.value }))
            }
            className={cn(inputClass, 'py-2.5')}
          />
        </FormField>

        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex rounded-lg border border-gray-200 bg-gray-50 p-0.5 dark:border-gray-600 dark:bg-gray-700/60">
            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({ ...prev, status: 'posted' }))
              }
              className={cn(
                'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                form.status === 'posted'
                  ? 'bg-white text-emerald-700 shadow-sm dark:bg-gray-800 dark:text-emerald-400'
                  : 'text-gray-500 dark:text-gray-400',
              )}
            >
              <Check className="h-3.5 w-3.5" />
              Confirmado
            </button>
            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({ ...prev, status: 'pending' }))
              }
              className={cn(
                'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                form.status === 'pending'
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
            onClick={() =>
              setForm((prev) => ({ ...prev, showNotes: !prev.showNotes }))
            }
            className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            {form.showNotes ? 'Ocultar nota' : '+ Nota'}
          </button>
        </div>

        {form.showNotes && (
          <textarea
            id="tx-notes"
            rows={2}
            maxLength={5000}
            placeholder="Nota opcional..."
            value={form.notes}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, notes: e.target.value }))
            }
            className={cn(inputClass, 'py-2.5')}
          />
        )}

        {error && <ErrorAlert message={error} compact />}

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
