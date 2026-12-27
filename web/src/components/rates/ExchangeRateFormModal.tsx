import { useEffect, useState, type FormEvent } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { api } from '../../lib/api';
import { CURRENCIES } from '../../lib/constants';
import { cn, formatDateInput } from '../../lib/format';
import type { CurrencyCode, ExchangeRate } from '../../types/models';
import { DrawerModal } from '../DrawerModal';
import { ErrorAlert } from '../ui/ErrorAlert';
import { FormField, inputClass } from '../ui/FormFields';

export interface ExchangeRateFormModalProps {
  open: boolean;
  editing: ExchangeRate | null;
  onClose: () => void;
  onSaved: () => void;
}

export function ExchangeRateFormModal({
  open,
  editing,
  onClose,
  onSaved,
}: ExchangeRateFormModalProps) {
  const [fromCurrency, setFromCurrency] = useState<CurrencyCode>('USD');
  const [toCurrency, setToCurrency] = useState<CurrencyCode>('UYU');
  const [effectiveDate, setEffectiveDate] = useState(formatDateInput());
  const [rateValue, setRateValue] = useState('');
  const [source, setSource] = useState('BCU');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setFromCurrency(editing.fromCurrencyCode);
      setToCurrency(editing.toCurrencyCode);
      setEffectiveDate(formatDateInput(editing.effectiveDate));
      setRateValue(editing.rate);
      setSource(editing.source ?? '');
      setNotes(editing.notes ?? '');
    } else {
      setFromCurrency('USD');
      setToCurrency('UYU');
      setEffectiveDate(formatDateInput());
      setRateValue('');
      setSource('BCU');
      setNotes('');
    }
    setFormError(null);
    setSubmitting(false);
  }, [open, editing]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (fromCurrency === toCurrency) {
      setFormError('Las monedas deben ser distintas.');
      return;
    }
    const numericRate = Number(rateValue);
    if (!Number.isFinite(numericRate) || numericRate <= 0) {
      setFormError('La cotización debe ser mayor a 0.');
      return;
    }
    const trimmedSource = source.trim();
    if (!trimmedSource) {
      setFormError('Indicá la fuente (ej: BCU, BROU, Manual).');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      if (editing) {
        await api.updateExchangeRate(editing.id, {
          fromCurrencyCode: fromCurrency,
          toCurrencyCode: toCurrency,
          effectiveDate,
          rate: numericRate,
          source: trimmedSource,
          notes: notes.trim() || null,
        });
      } else {
        await api.createExchangeRate({
          fromCurrencyCode: fromCurrency,
          toCurrencyCode: toCurrency,
          effectiveDate,
          rate: numericRate,
          source: trimmedSource,
          ...(notes.trim() ? { notes: notes.trim() } : {}),
        });
      }
      onClose();
      onSaved();
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar la cotización.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DrawerModal
      open={open}
      onClose={() => {
        if (!submitting) onClose();
      }}
      title={editing ? 'Editar cotización' : 'Nueva cotización'}
      size="sm"
    >
      <form
        onSubmit={(e) => {
          void handleSubmit(e);
        }}
        className="space-y-3.5"
      >
        {formError && <ErrorAlert message={formError} compact />}

        <div className="grid grid-cols-2 gap-3">
          <FormField htmlFor="rate-from" label="Desde">
            <select
              id="rate-from"
              value={fromCurrency}
              onChange={(e) => setFromCurrency(e.target.value as CurrencyCode)}
              className={inputClass}
            >
              {CURRENCIES.map((cur) => (
                <option key={cur} value={cur}>
                  {cur}
                </option>
              ))}
            </select>
          </FormField>

          <FormField htmlFor="rate-to" label="Hacia">
            <select
              id="rate-to"
              value={toCurrency}
              onChange={(e) => setToCurrency(e.target.value as CurrencyCode)}
              className={inputClass}
            >
              {CURRENCIES.map((cur) => (
                <option key={cur} value={cur}>
                  {cur}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <FormField htmlFor="rate-date" label="Fecha">
            <input
              id="rate-date"
              type="date"
              required
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              className={inputClass}
            />
          </FormField>

          <FormField htmlFor="rate-value" label="Valor">
            <input
              id="rate-value"
              type="number"
              required
              step="0.0001"
              min="0.0001"
              value={rateValue}
              onChange={(e) => setRateValue(e.target.value)}
              placeholder="42.50"
              className={cn(inputClass, 'tabular-nums')}
            />
          </FormField>
        </div>

        <FormField htmlFor="rate-source" label="Fuente">
          <input
            id="rate-source"
            type="text"
            required
            maxLength={100}
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder="BCU, BROU, Manual"
            className={inputClass}
          />
        </FormField>

        <FormField htmlFor="rate-notes" label="Notas">
          <input
            id="rate-notes"
            type="text"
            maxLength={5000}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Opcional"
            className={inputClass}
          />
        </FormField>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Check className="h-4 w-4" />
          )}
          <span>
            {submitting ? 'Guardando...' : editing ? 'Guardar' : 'Crear'}
          </span>
        </button>
      </form>
    </DrawerModal>
  );
}
