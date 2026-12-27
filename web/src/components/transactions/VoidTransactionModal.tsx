import { useEffect, useState, type FormEvent } from 'react';
import { Ban, Loader2 } from 'lucide-react';
import { api } from '../../lib/api';
import { formatDate, formatMoney } from '../../lib/format';
import type { Transaction } from '../../types/models';
import { DrawerModal } from '../DrawerModal';
import { ErrorAlert } from '../ui/ErrorAlert';
import { FormField, inputClass } from '../ui/FormFields';

export interface VoidTransactionModalProps {
  transaction: Transaction | null;
  onClose: () => void;
  onVoided: () => void;
}

export function VoidTransactionModal({
  transaction,
  onClose,
  onVoided,
}: VoidTransactionModalProps) {
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (transaction) {
      setReason('');
      setError(null);
      setSubmitting(false);
    }
  }, [transaction]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!transaction) return;
    const trimmed = reason.trim();
    if (!trimmed) {
      setError('Indicá un motivo.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await api.voidTransaction(transaction.id, trimmed);
      onClose();
      onVoided();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo anular el movimiento.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DrawerModal
      open={transaction !== null}
      onClose={() => {
        if (!submitting) onClose();
      }}
      title="Anular movimiento"
      size="sm"
    >
      {transaction && (
        <form
          onSubmit={(e) => {
            void handleSubmit(e);
          }}
          className="space-y-4"
        >
          <div className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm dark:border-gray-700 dark:bg-gray-700/50">
            <div className="truncate font-medium text-gray-900 dark:text-white">
              {transaction.description ||
                transaction.categoryName ||
                transaction.accountName}
            </div>
            <div className="mt-0.5 text-xs text-gray-500 tabular-nums dark:text-gray-400">
              {formatMoney(transaction.amount, transaction.currencyCode)} ·{' '}
              {formatDate(transaction.occurredAt)}
            </div>
          </div>

          {error && <ErrorAlert message={error} compact />}

          <FormField htmlFor="void-reason" label="Motivo">
            <textarea
              id="void-reason"
              rows={2}
              required
              maxLength={1000}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ej: cargado por duplicado"
              disabled={submitting}
              className={inputClass.replace(
                'focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20',
                'focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20',
              )}
            />
          </FormField>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Ban className="h-4 w-4" />
            )}
            <span>{submitting ? 'Anulando...' : 'Confirmar anulación'}</span>
          </button>
        </form>
      )}
    </DrawerModal>
  );
}
