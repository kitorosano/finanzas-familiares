import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { api } from '../../lib/api';
import {
  accountOptionLabel,
  formatDateInput,
  formatMoney,
  parsePositiveNumber,
} from '../../lib/format';
import type { Account, CreditCard, CurrencyCode } from '../../types/models';
import { DrawerModal } from '../DrawerModal';
import { ErrorAlert } from '../ui/ErrorAlert';
import { FormField, inputClass } from '../ui/FormFields';

export interface PayCreditCardModalProps {
  open: boolean;
  onClose: () => void;
  card: CreditCard | null;
  accounts: Account[];
  baseCurrencyCode: CurrencyCode;
  defaultAmount?: string;
  onPaid: () => void;
}

export function PayCreditCardModal({
  open,
  onClose,
  card,
  accounts,
  baseCurrencyCode,
  defaultAmount,
  onPaid,
}: PayCreditCardModalProps) {
  const [sourceAccountId, setSourceAccountId] = useState('');
  const [amount, setAmount] = useState('');
  const [exchangeRate, setExchangeRate] = useState('');
  const [occurredAt, setOccurredAt] = useState(() => formatDateInput());
  const [notes, setNotes] = useState('');
  const [loadingRate, setLoadingRate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const eligibleSources = useMemo(() => {
    if (!card) return [];
    return accounts.filter(
      (a) =>
        a.isActive &&
        a.accountType !== 'credit_card' &&
        a.id !== card.id &&
        a.currencyCode === card.currencyCode,
    );
  }, [accounts, card]);

  const isForeign = card ? card.currencyCode !== baseCurrencyCode : false;

  useEffect(() => {
    if (!open || !card) return;
    setError(null);
    setSourceAccountId(eligibleSources[0]?.id ?? '');
    const suggested =
      defaultAmount ??
      (Number(card.outstandingStatementBalance) > 0
        ? String(Number(card.outstandingStatementBalance))
        : Number(card.debtBalance) > 0
          ? String(Number(card.debtBalance))
          : '');
    setAmount(suggested);
    setOccurredAt(formatDateInput());
    setNotes('');
    setExchangeRate('');

    if (card.currencyCode !== baseCurrencyCode) {
      setLoadingRate(true);
      void api
        .getLatestExchangeRate(card.currencyCode, baseCurrencyCode)
        .then((rate) => {
          if (rate) setExchangeRate(String(Number(rate)));
        })
        .finally(() => setLoadingRate(false));
    }
  }, [open, card, eligibleSources, baseCurrencyCode, defaultAmount]);

  if (!card) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!sourceAccountId) {
      setError('Seleccioná una cuenta de origen en la misma moneda.');
      return;
    }
    const parsedAmount = parsePositiveNumber(amount);
    if (!parsedAmount) {
      setError('Ingresá un importe válido mayor que cero.');
      return;
    }
    let parsedRate: number | undefined;
    if (isForeign) {
      const r = parsePositiveNumber(exchangeRate);
      if (!r) {
        setError(`Ingresá la cotización de ${card.currencyCode} a ${baseCurrencyCode}.`);
        return;
      }
      parsedRate = r;
    }

    setSubmitting(true);
    try {
      await api.payCreditCard(card.id, {
        sourceAccountId,
        amount: parsedAmount,
        exchangeRateToBase: parsedRate,
        occurredAt,
        notes: notes.trim() || null,
      });
      onPaid();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo registrar el pago.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DrawerModal
      open={open}
      onClose={onClose}
      title={`Pagar ${card.name}`}
      size="sm"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {error && <ErrorAlert message={error} />}

        <div className="grid grid-cols-2 gap-2 rounded-xl border border-gray-200 bg-gray-50 p-3 text-xs dark:border-gray-700 dark:bg-gray-700/40">
          <div>
            <div className="text-gray-500 dark:text-gray-400">Deuda total</div>
            <div className="mt-0.5 font-semibold text-gray-900 tabular-nums dark:text-white">
              {formatMoney(card.debtBalance, card.currencyCode)}
            </div>
          </div>
          <div>
            <div className="text-gray-500 dark:text-gray-400">Estados pend.</div>
            <div className="mt-0.5 font-semibold text-rose-600 tabular-nums dark:text-rose-400">
              {formatMoney(card.outstandingStatementBalance, card.currencyCode)}
            </div>
          </div>
        </div>

        {eligibleSources.length === 0 ? (
          <ErrorAlert
            message={`No tenés cuentas activas en ${card.currencyCode} para pagar esta tarjeta.`}
          />
        ) : (
          <FormField htmlFor="cc-pay-source" label="Cuenta de origen">
            <select
              id="cc-pay-source"
              value={sourceAccountId}
              onChange={(e) => setSourceAccountId(e.target.value)}
              className={inputClass}
              required
            >
              {eligibleSources.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {accountOptionLabel(acc)}
                </option>
              ))}
            </select>
          </FormField>
        )}

        <div className="grid grid-cols-2 gap-3">
          <FormField
            htmlFor="cc-pay-amount"
            label={`Monto (${card.currencyCode})`}
          >
            <input
              id="cc-pay-amount"
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className={inputClass}
              required
            />
          </FormField>

          <FormField htmlFor="cc-pay-date" label="Fecha">
            <input
              id="cc-pay-date"
              type="date"
              value={occurredAt}
              onChange={(e) => setOccurredAt(e.target.value)}
              className={inputClass}
              required
            />
          </FormField>
        </div>

        {isForeign && (
          <FormField
            htmlFor="cc-pay-rate"
            label={`Cotización (1 ${card.currencyCode} → ${baseCurrencyCode})`}
          >
            <div className="relative">
              <input
                id="cc-pay-rate"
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

        <FormField htmlFor="cc-pay-notes" label="Notas (opcional)">
          <input
            id="cc-pay-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ej. Pago total resumen"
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
            disabled={submitting || eligibleSources.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Registrar pago</span>
          </button>
        </div>
      </form>
    </DrawerModal>
  );
}
