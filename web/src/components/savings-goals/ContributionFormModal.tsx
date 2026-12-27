import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { api } from '../../lib/api';
import {
  accountOptionLabel,
  formatDateInput,
  parsePositiveNumber,
} from '../../lib/format';
import type { Account, CurrencyCode, SavingsGoal } from '../../types/models';
import { DrawerModal } from '../DrawerModal';
import { ErrorAlert } from '../ui/ErrorAlert';
import { FormField, inputClass } from '../ui/FormFields';

export interface ContributionFormModalProps {
  open: boolean;
  onClose: () => void;
  goal: SavingsGoal | null;
  accounts: Account[];
  baseCurrencyCode: CurrencyCode;
  onSaved: () => void;
}

export function ContributionFormModal({
  open,
  onClose,
  goal,
  accounts,
  baseCurrencyCode,
  onSaved,
}: ContributionFormModalProps) {
  const [sourceAccountId, setSourceAccountId] = useState('');
  const [destinationAccountId, setDestinationAccountId] = useState('');
  const [amount, setAmount] = useState('');
  const [sourceAmount, setSourceAmount] = useState('');
  const [sourceRate, setSourceRate] = useState('');
  const [destRate, setDestRate] = useState('');
  const [occurredAt, setOccurredAt] = useState(() => formatDateInput());
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const eligibleAccounts = useMemo(
    () =>
      accounts.filter((a) => a.isActive && a.accountType !== 'credit_card'),
    [accounts],
  );

  const destinationAccounts = useMemo(() => {
    if (!goal) return [];
    return eligibleAccounts.filter((a) => a.currencyCode === goal.currencyCode);
  }, [eligibleAccounts, goal]);

  const sourceAccount = useMemo(
    () => eligibleAccounts.find((a) => a.id === sourceAccountId) ?? null,
    [eligibleAccounts, sourceAccountId],
  );

  const destAccount = useMemo(
    () => destinationAccounts.find((a) => a.id === destinationAccountId) ?? null,
    [destinationAccounts, destinationAccountId],
  );

  const diffCurrency =
    sourceAccount !== null &&
    destAccount !== null &&
    sourceAccount.currencyCode !== destAccount.currencyCode;

  const needSourceRate =
    sourceAccount !== null && sourceAccount.currencyCode !== baseCurrencyCode;
  const needDestRate =
    destAccount !== null &&
    destAccount.currencyCode !== baseCurrencyCode &&
    (!sourceAccount || destAccount.currencyCode !== sourceAccount.currencyCode);

  useEffect(() => {
    if (!open || !goal) return;
    setError(null);
    const dest = destinationAccounts[0]?.id ?? '';
    const src =
      eligibleAccounts.find((a) => a.id !== dest)?.id ?? '';
    setDestinationAccountId(dest);
    setSourceAccountId(src);
    setAmount('');
    setSourceAmount('');
    setSourceRate('');
    setDestRate('');
    setOccurredAt(formatDateInput());
    setNotes('');
  }, [open, goal, destinationAccounts, eligibleAccounts]);

  useEffect(() => {
    if (!open || !sourceAccount || sourceAccount.currencyCode === baseCurrencyCode) {
      return;
    }
    void api
      .getLatestExchangeRate(sourceAccount.currencyCode, baseCurrencyCode)
      .then((rate) => {
        if (rate) setSourceRate(String(Number(rate)));
      });
  }, [open, sourceAccount, baseCurrencyCode]);

  useEffect(() => {
    if (!open || !destAccount || destAccount.currencyCode === baseCurrencyCode) {
      return;
    }
    if (sourceAccount && destAccount.currencyCode === sourceAccount.currencyCode) {
      return;
    }
    void api
      .getLatestExchangeRate(destAccount.currencyCode, baseCurrencyCode)
      .then((rate) => {
        if (rate) setDestRate(String(Number(rate)));
      });
  }, [open, destAccount, sourceAccount, baseCurrencyCode]);

  if (!goal) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!sourceAccountId || !destinationAccountId) {
      setError('Seleccioná cuenta de origen y cuenta destino.');
      return;
    }
    if (sourceAccountId === destinationAccountId) {
      setError('La cuenta origen y destino deben ser distintas.');
      return;
    }
    const parsedAmount = parsePositiveNumber(amount);
    if (!parsedAmount) {
      setError('Ingresá un monto de aporte válido.');
      return;
    }

    let parsedSourceAmount: number | undefined;
    if (diffCurrency) {
      const sa = parsePositiveNumber(sourceAmount);
      if (!sa) {
        setError(`Ingresá el monto debitado en ${sourceAccount?.currencyCode}.`);
        return;
      }
      parsedSourceAmount = sa;
    }

    let parsedSourceRate: number | undefined;
    if (needSourceRate) {
      const r = parsePositiveNumber(sourceRate);
      if (!r) {
        setError(`Ingresá la cotización de ${sourceAccount?.currencyCode} a ${baseCurrencyCode}.`);
        return;
      }
      parsedSourceRate = r;
    }

    let parsedDestRate: number | undefined;
    if (needDestRate) {
      const r = parsePositiveNumber(destRate);
      if (!r) {
        setError(`Ingresá la cotización de ${destAccount?.currencyCode} a ${baseCurrencyCode}.`);
        return;
      }
      parsedDestRate = r;
    }

    setSubmitting(true);
    try {
      await api.createSavingsGoalContribution(goal.id, {
        sourceAccountId,
        destinationAccountId,
        amount: parsedAmount,
        sourceAmount: parsedSourceAmount,
        exchangeRateToBase: parsedSourceRate,
        transferExchangeRateToBase: parsedDestRate,
        occurredAt,
        notes: notes.trim() || null,
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo registrar el aporte.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DrawerModal
      open={open}
      onClose={onClose}
      title={`Aportar a ${goal.name}`}
      size="md"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {error && <ErrorAlert message={error} />}

        {destinationAccounts.length === 0 ? (
          <ErrorAlert
            message={`Necesitás una cuenta activa (no tarjeta) en ${goal.currencyCode} para recibir los aportes.`}
          />
        ) : (
          <>
            <FormField htmlFor="contrib-source" label="Cuenta de origen">
              <select
                id="contrib-source"
                value={sourceAccountId}
                onChange={(e) => setSourceAccountId(e.target.value)}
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

            <FormField
              htmlFor="contrib-dest"
              label={`Cuenta destino (${goal.currencyCode})`}
            >
              <select
                id="contrib-dest"
                value={destinationAccountId}
                onChange={(e) => setDestinationAccountId(e.target.value)}
                className={inputClass}
                required
              >
                {destinationAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {accountOptionLabel(acc)}
                  </option>
                ))}
              </select>
            </FormField>
          </>
        )}

        <div className="grid grid-cols-2 gap-3">
          <FormField
            htmlFor="contrib-amount"
            label={`Aporte (${goal.currencyCode})`}
          >
            <input
              id="contrib-amount"
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className={inputClass}
              required
            />
          </FormField>

          <FormField htmlFor="contrib-date" label="Fecha">
            <input
              id="contrib-date"
              type="date"
              value={occurredAt}
              onChange={(e) => setOccurredAt(e.target.value)}
              className={inputClass}
              required
            />
          </FormField>
        </div>

        {diffCurrency && sourceAccount && (
          <FormField
            htmlFor="contrib-source-amount"
            label={`Debitado de origen (${sourceAccount.currencyCode})`}
          >
            <input
              id="contrib-source-amount"
              type="text"
              inputMode="decimal"
              value={sourceAmount}
              onChange={(e) => setSourceAmount(e.target.value)}
              placeholder="0.00"
              className={inputClass}
              required
            />
          </FormField>
        )}

        {needSourceRate && sourceAccount && (
          <FormField
            htmlFor="contrib-source-rate"
            label={`Cotización origen (1 ${sourceAccount.currencyCode} → ${baseCurrencyCode})`}
          >
            <input
              id="contrib-source-rate"
              type="text"
              inputMode="decimal"
              value={sourceRate}
              onChange={(e) => setSourceRate(e.target.value)}
              placeholder="40.00"
              className={inputClass}
              required
            />
          </FormField>
        )}

        {needDestRate && destAccount && (
          <FormField
            htmlFor="contrib-dest-rate"
            label={`Cotización destino (1 ${destAccount.currencyCode} → ${baseCurrencyCode})`}
          >
            <input
              id="contrib-dest-rate"
              type="text"
              inputMode="decimal"
              value={destRate}
              onChange={(e) => setDestRate(e.target.value)}
              placeholder="40.00"
              className={inputClass}
              required
            />
          </FormField>
        )}

        <FormField htmlFor="contrib-notes" label="Notas (opcional)">
          <input
            id="contrib-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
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
            disabled={submitting || destinationAccounts.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Registrar aporte</span>
          </button>
        </div>
      </form>
    </DrawerModal>
  );
}
