import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { api } from '../../lib/api';
import { CURRENCIES } from '../../lib/constants';
import {
  currentMonthRange,
  formatDateInput,
  parsePositiveNumber,
} from '../../lib/format';
import type { Budget, Category, CurrencyCode } from '../../types/models';
import { DrawerModal } from '../DrawerModal';
import { ErrorAlert } from '../ui/ErrorAlert';
import { FormField, ToggleRow, inputClass } from '../ui/FormFields';

export interface BudgetFormModalProps {
  open: boolean;
  onClose: () => void;
  categories: Category[];
  baseCurrencyCode: CurrencyCode;
  initialBudget: Budget | null;
  onSaved: () => void;
}

export function BudgetFormModal({
  open,
  onClose,
  categories,
  baseCurrencyCode,
  initialBudget,
  onSaved,
}: BudgetFormModalProps) {
  const isEditing = initialBudget !== null;
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [amount, setAmount] = useState('');
  const [currencyCode, setCurrencyCode] = useState<CurrencyCode>(baseCurrencyCode);
  const [exchangeRate, setExchangeRate] = useState('');
  const [notes, setNotes] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [loadingRate, setLoadingRate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const expenseCategories = useMemo(
    () =>
      categories.filter(
        (c) =>
          c.categoryType === 'expense' &&
          (c.isActive || c.id === initialBudget?.categoryId),
      ),
    [categories, initialBudget?.categoryId],
  );

  const isForeign = currencyCode !== baseCurrencyCode;

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (initialBudget) {
      setName(initialBudget.name ?? '');
      setCategoryId(initialBudget.categoryId);
      setPeriodStart(formatDateInput(initialBudget.periodStart));
      setPeriodEnd(formatDateInput(initialBudget.periodEnd));
      setAmount(String(Number(initialBudget.amount)));
      setCurrencyCode(initialBudget.currencyCode);
      setExchangeRate(
        initialBudget.exchangeRateToBase
          ? String(Number(initialBudget.exchangeRateToBase))
          : '',
      );
      setNotes(initialBudget.notes ?? '');
      setIsActive(initialBudget.isActive);
    } else {
      const range = currentMonthRange();
      setName('');
      setCategoryId(expenseCategories[0]?.id ?? '');
      setPeriodStart(range.from);
      setPeriodEnd(range.to);
      setAmount('');
      setCurrencyCode(baseCurrencyCode);
      setExchangeRate('');
      setNotes('');
      setIsActive(true);
    }
  }, [open, initialBudget, baseCurrencyCode, expenseCategories]);

  useEffect(() => {
    if (!open || currencyCode === baseCurrencyCode) return;
    if (
      initialBudget &&
      initialBudget.currencyCode === currencyCode &&
      initialBudget.exchangeRateToBase
    ) {
      return;
    }
    setLoadingRate(true);
    void api
      .getLatestExchangeRate(currencyCode, baseCurrencyCode)
      .then((rate) => {
        if (rate) setExchangeRate(String(Number(rate)));
      })
      .finally(() => setLoadingRate(false));
  }, [open, currencyCode, baseCurrencyCode, initialBudget]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!categoryId) {
      setError('Seleccioná una categoría de gasto.');
      return;
    }
    if (!periodStart || !periodEnd || periodStart > periodEnd) {
      setError('El rango de fechas no es válido.');
      return;
    }
    const parsedAmount = parsePositiveNumber(amount);
    if (!parsedAmount) {
      setError('Ingresá un monto válido mayor que cero.');
      return;
    }
    let parsedRate: number | undefined;
    if (isForeign) {
      const r = parsePositiveNumber(exchangeRate);
      if (!r) {
        setError(`Ingresá la cotización de ${currencyCode} a ${baseCurrencyCode}.`);
        return;
      }
      parsedRate = r;
    }

    setSubmitting(true);
    try {
      if (isEditing && initialBudget) {
        await api.updateBudget(initialBudget.id, {
          name: name.trim() || null,
          categoryId,
          periodStart,
          periodEnd,
          amount: parsedAmount,
          currencyCode,
          exchangeRateToBase: parsedRate,
          notes: notes.trim() || null,
          isActive,
        });
      } else {
        await api.createBudget({
          name: name.trim() || undefined,
          categoryId,
          periodStart,
          periodEnd,
          amount: parsedAmount,
          currencyCode,
          exchangeRateToBase: parsedRate,
          notes: notes.trim() || undefined,
        });
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo guardar el presupuesto.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DrawerModal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Editar presupuesto' : 'Nuevo presupuesto'}
      size="md"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {error && <ErrorAlert message={error} />}

        <FormField htmlFor="budget-name" label="Nombre (opcional)">
          <input
            id="budget-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Supermercado mensual"
            className={inputClass}
          />
        </FormField>

        <FormField htmlFor="budget-category" label="Categoría de gasto">
          <select
            id="budget-category"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className={inputClass}
            required
          >
            {expenseCategories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.parentName ? `${cat.parentName} › ${cat.name}` : cat.name}
              </option>
            ))}
          </select>
        </FormField>

        <div className="grid grid-cols-2 gap-3">
          <FormField htmlFor="budget-start" label="Desde">
            <input
              id="budget-start"
              type="date"
              value={periodStart}
              onChange={(e) => setPeriodStart(e.target.value)}
              className={inputClass}
              required
            />
          </FormField>
          <FormField htmlFor="budget-end" label="Hasta">
            <input
              id="budget-end"
              type="date"
              value={periodEnd}
              onChange={(e) => setPeriodEnd(e.target.value)}
              className={inputClass}
              required
            />
          </FormField>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <FormField htmlFor="budget-amount" label="Límite">
            <input
              id="budget-amount"
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className={inputClass}
              required
            />
          </FormField>
          <FormField htmlFor="budget-currency" label="Moneda">
            <select
              id="budget-currency"
              value={currencyCode}
              onChange={(e) => setCurrencyCode(e.target.value as CurrencyCode)}
              className={inputClass}
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        {isForeign && (
          <FormField
            htmlFor="budget-rate"
            label={`Cotización (1 ${currencyCode} → ${baseCurrencyCode})`}
          >
            <div className="relative">
              <input
                id="budget-rate"
                type="text"
                inputMode="decimal"
                value={exchangeRate}
                onChange={(e) => setExchangeRate(e.target.value)}
                placeholder="40.00"
                className={inputClass}
                required
              />
              {loadingRate && (
                <Loader2 className="absolute right-3 top-2.5 h-4 w-4 animate-spin text-gray-400" />
              )}
            </div>
          </FormField>
        )}

        <FormField htmlFor="budget-notes" label="Notas (opcional)">
          <input
            id="budget-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className={inputClass}
          />
        </FormField>

        {isEditing && (
          <ToggleRow
            label="Presupuesto activo"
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
