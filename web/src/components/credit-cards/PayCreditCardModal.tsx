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
import { ModalFooter } from '../ui/ModalFooter';

export interface PayCreditCardModalProps {
  open: boolean;
  onClose: () => void;
  card: CreditCard | null;
  accounts: Account[];
  baseCurrencyCode: CurrencyCode;
  defaultAmount?: string;
  subtitle?: string;
  onPaid: () => void;
}

function normalizeInstitution(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase();
}

export function PayCreditCardModal({
  open,
  onClose,
  card,
  accounts,
  baseCurrencyCode,
  defaultAmount,
  subtitle,
  onPaid,
}: PayCreditCardModalProps) {
  const [sourceAccountId, setSourceAccountId] = useState('');
  const [amount, setAmount] = useState('');
  const [exchangeRate, setExchangeRate] = useState('');
  const [sourceAmountOverride, setSourceAmountOverride] = useState('');
  const [editingDebit, setEditingDebit] = useState(false);
  const [occurredAt, setOccurredAt] = useState(() => formatDateInput());
  const [notes, setNotes] = useState('');
  const [loadingRate, setLoadingRate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const eligibleSources = useMemo(() => {
    if (!card) return [];
    const cardInst = normalizeInstitution(card.institution);
    return accounts
      .filter(
        (a) =>
          a.isActive &&
          a.accountType === 'bank' &&
          a.id !== card.id &&
          cardInst !== '' &&
          normalizeInstitution(a.institution) === cardInst &&
          a.holderUserId === card.holderUserId,
      )
      .sort((a, b) => {
        const aSame = a.currencyCode === card.currencyCode ? 0 : 1;
        const bSame = b.currencyCode === card.currencyCode ? 0 : 1;
        if (aSame !== bSame) return aSame - bSame;
        return a.name.localeCompare(b.name);
      });
  }, [accounts, card]);

  const selectedSource = useMemo(
    () => eligibleSources.find((a) => a.id === sourceAccountId) ?? null,
    [eligibleSources, sourceAccountId],
  );

  const isCrossCurrency = Boolean(
    selectedSource && card && selectedSource.currencyCode !== card.currencyCode,
  );

  const pairInfo = useMemo<{
    fromCurrency: CurrencyCode;
    toCurrency: CurrencyCode;
    mode: 'card_to_source' | 'source_to_card';
  } | null>(() => {
    if (!card || !selectedSource || !isCrossCurrency) return null;
    if (selectedSource.currencyCode === baseCurrencyCode) {
      return {
        fromCurrency: card.currencyCode,
        toCurrency: baseCurrencyCode,
        mode: 'card_to_source',
      };
    }
    if (card.currencyCode === baseCurrencyCode) {
      return {
        fromCurrency: selectedSource.currencyCode,
        toCurrency: baseCurrencyCode,
        mode: 'source_to_card',
      };
    }
    return {
      fromCurrency: card.currencyCode,
      toCurrency: selectedSource.currencyCode,
      mode: 'card_to_source',
    };
  }, [card, selectedSource, isCrossCurrency, baseCurrencyCode]);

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
    setSourceAmountOverride('');
    setEditingDebit(false);
  }, [open, card, eligibleSources, defaultAmount]);

  useEffect(() => {
    if (!open || !pairInfo) {
      setExchangeRate('');
      setSourceAmountOverride('');
      setEditingDebit(false);
      return;
    }

    let cancelled = false;
    setSourceAmountOverride('');
    setEditingDebit(false);
    setLoadingRate(true);
    void api
      .getLatestExchangeRate(pairInfo.fromCurrency, pairInfo.toCurrency)
      .then((rate) => {
        if (!cancelled && rate) {
          setExchangeRate(String(Number(rate)));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingRate(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, pairInfo]);

  const parsedCardAmount = parsePositiveNumber(amount);
  const parsedRate = parsePositiveNumber(exchangeRate);

  const calculatedSourceAmount = useMemo(() => {
    if (!isCrossCurrency || !pairInfo || !parsedCardAmount || !parsedRate) {
      return null;
    }
    const raw =
      pairInfo.mode === 'card_to_source'
        ? parsedCardAmount * parsedRate
        : parsedCardAmount / parsedRate;
    return Number(raw.toFixed(2));
  }, [isCrossCurrency, pairInfo, parsedCardAmount, parsedRate]);

  const effectiveSourceAmount = editingDebit
    ? parsePositiveNumber(sourceAmountOverride)
    : calculatedSourceAmount;

  if (!card) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedSource) {
      setError('Seleccioná una cuenta de débito bancaria del mismo banco y titular.');
      return;
    }
    if (!parsedCardAmount) {
      setError('Ingresá un importe válido mayor que cero.');
      return;
    }

    const payload: Parameters<typeof api.payCreditCard>[1] = {
      sourceAccountId: selectedSource.id,
      amount: parsedCardAmount,
      occurredAt,
      notes: notes.trim() || null,
    };

    if (isCrossCurrency && pairInfo) {
      if (!parsedRate) {
        setError(
          `Ingresá la cotización de ${pairInfo.fromCurrency} a ${pairInfo.toCurrency}.`,
        );
        return;
      }
      if (!effectiveSourceAmount) {
        setError(
          `Ingresá un monto válido a debitar en ${selectedSource.currencyCode}.`,
        );
        return;
      }

      payload.sourceAmount = effectiveSourceAmount;
      if (
        card.currencyCode !== baseCurrencyCode &&
        selectedSource.currencyCode === baseCurrencyCode
      ) {
        payload.exchangeRateToBase = parsedRate;
        payload.sourceExchangeRateToBase = 1;
      } else if (
        card.currencyCode === baseCurrencyCode &&
        selectedSource.currencyCode !== baseCurrencyCode
      ) {
        payload.exchangeRateToBase = 1;
        payload.sourceExchangeRateToBase = parsedRate;
      }
    }

    setSubmitting(true);
    try {
      await api.payCreditCard(card.id, payload);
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
        {subtitle && (
          <div className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-800 dark:bg-blue-900/30 dark:text-blue-200">
            {subtitle}
          </div>
        )}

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
          <ErrorAlert message="No tenés cuentas de débito bancarias activas del mismo banco y titular para pagar esta tarjeta." />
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

        {isCrossCurrency && pairInfo && selectedSource && (
          <div className="space-y-2.5 rounded-xl border border-blue-200 bg-blue-50/70 p-3 dark:border-blue-800/60 dark:bg-blue-900/20">
            <FormField
              htmlFor="cc-pay-rate"
              label={`Cotización (1 ${pairInfo.fromCurrency} → ${pairInfo.toCurrency})`}
            >
              <div className="relative">
                <input
                  id="cc-pay-rate"
                  type="text"
                  inputMode="decimal"
                  value={exchangeRate}
                  onChange={(e) => {
                    setExchangeRate(e.target.value);
                    if (editingDebit) {
                      setEditingDebit(false);
                      setSourceAmountOverride('');
                    }
                  }}
                  placeholder="40.00"
                  className={inputClass}
                  required
                />
                {loadingRate && (
                  <Loader2 className="absolute right-3 top-2.5 h-4 w-4 animate-spin text-gray-400" />
                )}
              </div>
            </FormField>

            <div className="flex items-center justify-between gap-2 text-xs text-blue-900 dark:text-blue-100">
              <span>
                {effectiveSourceAmount
                  ? `Se debitarán ${formatMoney(effectiveSourceAmount, selectedSource.currencyCode)} de ${selectedSource.name}`
                  : `Ingresá la cotización para calcular el débito en ${selectedSource.currencyCode}.`}
              </span>
              {calculatedSourceAmount !== null && (
                <button
                  type="button"
                  onClick={() => {
                    if (editingDebit) {
                      setEditingDebit(false);
                      setSourceAmountOverride('');
                    } else {
                      setEditingDebit(true);
                      setSourceAmountOverride(String(calculatedSourceAmount));
                    }
                  }}
                  className="shrink-0 font-medium text-blue-700 hover:underline dark:text-blue-300"
                >
                  {editingDebit ? 'Usar cálculo' : 'Editar débito'}
                </button>
              )}
            </div>

            {editingDebit && (
              <FormField
                htmlFor="cc-pay-source-amount"
                label={`Monto exacto a debitar (${selectedSource.currencyCode})`}
              >
                <input
                  id="cc-pay-source-amount"
                  type="text"
                  inputMode="decimal"
                  value={sourceAmountOverride}
                  onChange={(e) => setSourceAmountOverride(e.target.value)}
                  placeholder="0.00"
                  className={inputClass}
                  required
                />
              </FormField>
            )}
          </div>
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

        <ModalFooter
          onCancel={onClose}
          submitLabel="Registrar pago"
          submittingLabel="Registrando..."
          submitting={submitting}
          disabled={eligibleSources.length === 0}
        />
      </form>
    </DrawerModal>
  );
}
