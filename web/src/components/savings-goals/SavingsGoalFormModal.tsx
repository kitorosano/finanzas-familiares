import { useEffect, useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { api } from '../../lib/api';
import { CURRENCIES, SAVINGS_GOAL_STATUS_META } from '../../lib/constants';
import { formatDateInput, parsePositiveNumber } from '../../lib/format';
import type {
  CurrencyCode,
  SavingsGoal,
  SavingsGoalStatus,
} from '../../types/models';
import { DrawerModal } from '../DrawerModal';
import { ErrorAlert } from '../ui/ErrorAlert';
import { FormField, inputClass } from '../ui/FormFields';

export interface SavingsGoalFormModalProps {
  open: boolean;
  onClose: () => void;
  baseCurrencyCode: CurrencyCode;
  initialGoal: SavingsGoal | null;
  onSaved: () => void;
}

const GOAL_STATUSES: SavingsGoalStatus[] = [
  'active',
  'completed',
  'paused',
  'cancelled',
];

export function SavingsGoalFormModal({
  open,
  onClose,
  baseCurrencyCode,
  initialGoal,
  onSaved,
}: SavingsGoalFormModalProps) {
  const isEditing = initialGoal !== null;
  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [currencyCode, setCurrencyCode] = useState<CurrencyCode>(baseCurrencyCode);
  const [targetDate, setTargetDate] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<SavingsGoalStatus>('active');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (initialGoal) {
      setName(initialGoal.name);
      setTargetAmount(String(Number(initialGoal.targetAmount)));
      setCurrencyCode(initialGoal.currencyCode);
      setTargetDate(
        initialGoal.targetDate ? formatDateInput(initialGoal.targetDate) : '',
      );
      setDescription(initialGoal.description ?? '');
      setStatus(initialGoal.status);
    } else {
      setName('');
      setTargetAmount('');
      setCurrencyCode(baseCurrencyCode);
      setTargetDate('');
      setDescription('');
      setStatus('active');
    }
  }, [open, initialGoal, baseCurrencyCode]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Ingresá un nombre para el objetivo.');
      return;
    }
    const parsedTarget = parsePositiveNumber(targetAmount);
    if (!parsedTarget) {
      setError('Ingresá un monto objetivo mayor que cero.');
      return;
    }

    setSubmitting(true);
    try {
      if (isEditing && initialGoal) {
        await api.updateSavingsGoal(initialGoal.id, {
          name: name.trim(),
          targetAmount: parsedTarget,
          currencyCode,
          targetDate: targetDate.trim() || null,
          description: description.trim() || null,
          status,
        });
      } else {
        await api.createSavingsGoal({
          name: name.trim(),
          targetAmount: parsedTarget,
          currencyCode,
          targetDate: targetDate.trim() || undefined,
          description: description.trim() || undefined,
        });
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo guardar el objetivo.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DrawerModal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Editar objetivo' : 'Nuevo objetivo'}
      size="md"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {error && <ErrorAlert message={error} />}

        <FormField htmlFor="goal-name" label="Nombre">
          <input
            id="goal-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Fondo de emergencia"
            className={inputClass}
            required
          />
        </FormField>

        <div className="grid grid-cols-2 gap-3">
          <FormField htmlFor="goal-target" label="Monto objetivo">
            <input
              id="goal-target"
              type="text"
              inputMode="decimal"
              value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
              placeholder="0.00"
              className={inputClass}
              required
            />
          </FormField>
          <FormField htmlFor="goal-currency" label="Moneda">
            <select
              id="goal-currency"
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

        <FormField htmlFor="goal-date" label="Fecha objetivo (opcional)">
          <input
            id="goal-date"
            type="date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            className={inputClass}
          />
        </FormField>

        {isEditing && (
          <FormField htmlFor="goal-status" label="Estado">
            <select
              id="goal-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as SavingsGoalStatus)}
              className={inputClass}
            >
              {GOAL_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {SAVINGS_GOAL_STATUS_META[s].label}
                </option>
              ))}
            </select>
          </FormField>
        )}

        <FormField htmlFor="goal-desc" label="Descripción (opcional)">
          <input
            id="goal-desc"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={inputClass}
          />
        </FormField>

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
