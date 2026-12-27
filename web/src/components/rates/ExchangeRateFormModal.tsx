import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { CURRENCIES } from '../../lib/constants';
import { cn, formatDateInput, parsePositiveNumber } from '../../lib/format';
import type { CurrencyCode, ExchangeRate } from '../../types/models';
import { DrawerModal } from '../DrawerModal';
import { ErrorAlert } from '../ui/ErrorAlert';
import { FormField, inputClass } from '../ui/FormFields';
import { ModalFooter } from '../ui/ModalFooter';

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
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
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
    setConfirmDelete(false);
    setDeleting(false);
    setFormError(null);
    setSubmitting(false);
  }, [open, editing]);

  const handleDelete = async () => {
    if (!editing || deleting) return;
    setDeleting(true);
    setFormError(null);
    try {
      await api.deleteExchangeRate(editing.id);
      onClose();
      onSaved();
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'No se pudo eliminar la cotización.',
      );
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (fromCurrency === toCurrency) {
      setFormError('Las monedas deben ser distintas.');
      return;
    }
    const numericRate = parsePositiveNumber(rateValue);
    if (!numericRate) {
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
        if (!submitting && !deleting) onClose();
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
              type="text"
              inputMode="decimal"
              required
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

        {editing && (
          <div className="border-t border-gray-100 pt-3 dark:border-gray-700/70">
            {confirmDelete ? (
              <div className="flex flex-col gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 dark:border-rose-900/50 dark:bg-rose-900/20">
                <p className="text-xs font-medium text-rose-700 dark:text-rose-300">
                  ¿Eliminar esta cotización?
                </p>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:bg-white/80 disabled:opacity-50 dark:text-gray-200 dark:hover:bg-gray-800/70"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => {
                      void handleDelete();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-rose-700 disabled:opacity-60"
                  >
                    {deleting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                    <span>Sí, eliminar</span>
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={submitting || deleting}
                onClick={() => setConfirmDelete(true)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-50 dark:border-rose-900/50 dark:bg-rose-900/20 dark:text-rose-300 dark:hover:bg-rose-900/35"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Eliminar cotización</span>
              </button>
            )}
          </div>
        )}

        <ModalFooter
          onCancel={onClose}
          submitLabel={editing ? 'Guardar' : 'Crear'}
          submittingLabel="Guardando..."
          submitting={submitting || deleting}
        />
      </form>
    </DrawerModal>
  );
}
