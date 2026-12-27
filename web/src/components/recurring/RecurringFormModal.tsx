import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { api } from '../../lib/api';
import { RECURRING_FREQUENCY_LABELS } from '../../lib/constants';
import {
  accountOptionLabel,
  cn,
  formatDateInput,
  parsePositiveNumber,
} from '../../lib/format';
import type {
  Account,
  Category,
  RecurringTransaction,
  RecurringTransactionFrequency,
  RecurringTransactionType,
} from '../../types/models';
import { DrawerModal } from '../DrawerModal';
import { ErrorAlert } from '../ui/ErrorAlert';
import { FormField, ToggleRow, inputClass } from '../ui/FormFields';

export interface RecurringFormModalProps {
  open: boolean;
  onClose: () => void;
  accounts: Account[];
  categories: Category[];
  initialItem: RecurringTransaction | null;
  onSaved: () => void;
}

const FREQUENCIES: RecurringTransactionFrequency[] = [
  'daily',
  'weekly',
  'monthly',
  'yearly',
];

export function RecurringFormModal({
  open,
  onClose,
  accounts,
  categories,
  initialItem,
  onSaved,
}: RecurringFormModalProps) {
  const isEditing = initialItem !== null;
  const [transactionType, setTransactionType] =
    useState<RecurringTransactionType>('expense');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [frequency, setFrequency] =
    useState<RecurringTransactionFrequency>('monthly');
  const [intervalValue, setIntervalValue] = useState('1');
  const [startDate, setStartDate] = useState(() => formatDateInput());
  const [endDate, setEndDate] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const eligibleAccounts = useMemo(() => {
    return accounts.filter((a) => {
      if (!a.isActive && a.id !== initialItem?.accountId) return false;
      if (transactionType === 'income' && a.accountType === 'credit_card') {
        return false;
      }
      return true;
    });
  }, [accounts, transactionType, initialItem?.accountId]);

  const eligibleCategories = useMemo(() => {
    return categories.filter(
      (c) =>
        c.categoryType === transactionType &&
        (c.isActive || c.id === initialItem?.categoryId),
    );
  }, [categories, transactionType, initialItem?.categoryId]);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (initialItem) {
      setTransactionType(initialItem.transactionType);
      setDescription(initialItem.description);
      setAmount(String(Number(initialItem.amount)));
      setAccountId(initialItem.accountId);
      setCategoryId(initialItem.categoryId);
      setFrequency(initialItem.frequency);
      setIntervalValue(String(initialItem.intervalValue));
      setStartDate(formatDateInput(initialItem.startDate));
      setEndDate(
        initialItem.endDate ? formatDateInput(initialItem.endDate) : '',
      );
      setIsActive(initialItem.isActive);
    } else {
      setTransactionType('expense');
      setDescription('');
      setAmount('');
      setAccountId('');
      setCategoryId('');
      setFrequency('monthly');
      setIntervalValue('1');
      setStartDate(formatDateInput());
      setEndDate('');
      setIsActive(true);
    }
  }, [open, initialItem]);

  useEffect(() => {
    if (!open) return;
    if (!eligibleAccounts.some((a) => a.id === accountId)) {
      setAccountId(eligibleAccounts[0]?.id ?? '');
    }
  }, [open, eligibleAccounts, accountId]);

  useEffect(() => {
    if (!open) return;
    if (!eligibleCategories.some((c) => c.id === categoryId)) {
      setCategoryId(eligibleCategories[0]?.id ?? '');
    }
  }, [open, eligibleCategories, categoryId]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!description.trim()) {
      setError('Ingresá una descripción.');
      return;
    }
    const parsedAmount = parsePositiveNumber(amount);
    if (!parsedAmount) {
      setError('Ingresá un monto mayor que cero.');
      return;
    }
    const parsedInterval = Number.parseInt(intervalValue, 10);
    if (!Number.isInteger(parsedInterval) || parsedInterval < 1 || parsedInterval > 3650) {
      setError('El intervalo debe ser un entero entre 1 y 3650.');
      return;
    }
    if (!accountId || !categoryId) {
      setError('Seleccioná cuenta y categoría.');
      return;
    }
    if (endDate && endDate < startDate) {
      setError('La fecha de fin no puede ser anterior al inicio.');
      return;
    }

    setSubmitting(true);
    try {
      if (isEditing && initialItem) {
        await api.updateRecurringTransaction(initialItem.id, {
          transactionType,
          description: description.trim(),
          amount: parsedAmount,
          accountId,
          categoryId,
          frequency,
          intervalValue: parsedInterval,
          startDate,
          endDate: endDate.trim() || null,
          isActive,
        });
      } else {
        await api.createRecurringTransaction({
          transactionType,
          description: description.trim(),
          amount: parsedAmount,
          accountId,
          categoryId,
          frequency,
          intervalValue: parsedInterval,
          startDate,
          endDate: endDate.trim() || undefined,
        });
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar el movimiento recurrente.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DrawerModal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Editar recurrente' : 'Nuevo recurrente'}
      size="md"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {error && <ErrorAlert message={error} />}

        <div className="grid grid-cols-2 gap-1 rounded-xl border border-gray-200 bg-gray-100 p-1 dark:border-gray-700 dark:bg-gray-700/50">
          {(['expense', 'income'] as const).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setTransactionType(type)}
              className={cn(
                'rounded-lg py-1.5 text-sm font-medium transition-colors',
                transactionType === type
                  ? type === 'expense'
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'bg-emerald-600 text-white shadow-sm'
                  : 'text-gray-600 hover:text-gray-900 dark:text-gray-300',
              )}
            >
              {type === 'expense' ? 'Gasto' : 'Ingreso'}
            </button>
          ))}
        </div>

        <FormField htmlFor="rec-desc" label="Descripción">
          <input
            id="rec-desc"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ej. Alquiler, Netflix, Sueldo"
            className={inputClass}
            required
          />
        </FormField>

        <div className="grid grid-cols-2 gap-3">
          <FormField htmlFor="rec-amount" label="Monto">
            <input
              id="rec-amount"
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className={inputClass}
              required
            />
          </FormField>

          <FormField htmlFor="rec-interval" label="Cada (intervalo)">
            <input
              id="rec-interval"
              type="number"
              min={1}
              max={3650}
              value={intervalValue}
              onChange={(e) => setIntervalValue(e.target.value)}
              className={inputClass}
              required
            />
          </FormField>
        </div>

        <FormField htmlFor="rec-frequency" label="Frecuencia">
          <select
            id="rec-frequency"
            value={frequency}
            onChange={(e) =>
              setFrequency(e.target.value as RecurringTransactionFrequency)
            }
            className={inputClass}
          >
            {FREQUENCIES.map((f) => (
              <option key={f} value={f}>
                {RECURRING_FREQUENCY_LABELS[f].singular}
              </option>
            ))}
          </select>
        </FormField>

        <FormField htmlFor="rec-account" label="Cuenta">
          <select
            id="rec-account"
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
            className={inputClass}
            required
          >
            {eligibleAccounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {accountOptionLabel(acc)}
              </option>
            ))}
          </select>
        </FormField>

        <FormField htmlFor="rec-category" label="Categoría">
          <select
            id="rec-category"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className={inputClass}
            required
          >
            {eligibleCategories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.parentName ? `${cat.parentName} › ${cat.name}` : cat.name}
              </option>
            ))}
          </select>
        </FormField>

        <div className="grid grid-cols-2 gap-3">
          <FormField htmlFor="rec-start" label="Inicio">
            <input
              id="rec-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className={inputClass}
              required
            />
          </FormField>
          <FormField htmlFor="rec-end" label="Fin (opcional)">
            <input
              id="rec-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className={inputClass}
            />
          </FormField>
        </div>

        {isEditing && (
          <ToggleRow
            label="Recurrente activo"
            checked={isActive}
            onChange={setIsActive}
          />
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{isEditing ? 'Guardar' : 'Crear'}</span>
          </button>
        </div>
      </form>
    </DrawerModal>
  );
}
