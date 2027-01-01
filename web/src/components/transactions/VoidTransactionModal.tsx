import { useEffect, useState, type FormEvent } from 'react';
import { Ban, Info } from 'lucide-react';
import { api } from '../../lib/api';
import { formatDate, formatMoney } from '../../lib/format';
import type { Transaction } from '../../types/models';
import { DrawerModal } from '../DrawerModal';
import { ErrorAlert } from '../ui/ErrorAlert';
import { FormField, inputClass } from '../ui/FormFields';
import { ModalFooter } from '../ui/ModalFooter';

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

          {transaction.creditCardPurchaseId && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-800/60 dark:bg-amber-900/20 dark:text-amber-200">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Al anular esta compra se quitarán sus cuotas de los estados de
                cuenta. Solo es posible si ningún resumen afectado tiene pagos
                aplicados.
              </span>
            </div>
          )}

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

          <ModalFooter
            onCancel={onClose}
            submitLabel="Anular"
            submittingLabel="Anulando..."
            submitting={submitting}
            variant="danger"
            icon={Ban}
          />
        </form>
      )}
    </DrawerModal>
  );
}
