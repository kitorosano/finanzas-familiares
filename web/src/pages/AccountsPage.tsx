import { useCallback, useEffect, useState, type ComponentType, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Banknote,
  Check,
  CircleDot,
  CreditCard,
  Eye,
  EyeOff,
  Landmark,
  Loader2,
  Pencil,
  Plus,
  Power,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { DrawerModal } from '../components/DrawerModal';
import {
  api,
  type Account,
  type AccountType,
  type CreateAccountInput,
  type CurrencyCode,
  type UpdateAccountInput,
} from '../lib/api';
import { cn, formatDateInput, formatMoney } from '../lib/format';

export interface AccountsPageProps {
  refreshKey: number;
  onChanged: () => void;
}

const ACCOUNT_TYPE_META: Record<
  AccountType,
  { label: string; icon: ComponentType<{ className?: string }> }
> = {
  cash: { label: 'Efectivo', icon: Banknote },
  bank: { label: 'Banco', icon: Landmark },
  digital_wallet: { label: 'Billetera', icon: Wallet },
  credit_card: { label: 'Tarjeta', icon: CreditCard },
  investment: { label: 'Inversión', icon: TrendingUp },
  other: { label: 'Otra', icon: CircleDot },
};

const ACCOUNT_TYPES: AccountType[] = [
  'bank',
  'cash',
  'digital_wallet',
  'credit_card',
  'investment',
  'other',
];

const CURRENCIES: CurrencyCode[] = ['UYU', 'USD', 'ARS', 'BRL'];

interface AccountFormState {
  name: string;
  accountType: AccountType;
  currencyCode: CurrencyCode;
  institution: string;
  openingBalance: string;
  openingBalanceDate: string;
  includeInNetWorth: boolean;
  creditLimit: string;
  statementClosingDay: string;
  paymentDueDay: string;
  paymentDueMonthOffset: string;
  notes: string;
}

function emptyForm(): AccountFormState {
  return {
    name: '',
    accountType: 'bank',
    currencyCode: 'UYU',
    institution: '',
    openingBalance: '0',
    openingBalanceDate: formatDateInput(),
    includeInNetWorth: true,
    creditLimit: '',
    statementClosingDay: '',
    paymentDueDay: '',
    paymentDueMonthOffset: '1',
    notes: '',
  };
}

function accountToForm(acc: Account): AccountFormState {
  return {
    name: acc.name,
    accountType: acc.accountType,
    currencyCode: acc.currencyCode,
    institution: acc.institution ?? '',
    openingBalance: acc.openingBalance,
    openingBalanceDate: formatDateInput(acc.openingBalanceDate),
    includeInNetWorth: acc.includeInNetWorth,
    creditLimit: acc.creditLimit ?? '',
    statementClosingDay:
      acc.statementClosingDay !== null ? String(acc.statementClosingDay) : '',
    paymentDueDay: acc.paymentDueDay !== null ? String(acc.paymentDueDay) : '',
    paymentDueMonthOffset:
      acc.paymentDueMonthOffset !== null
        ? String(acc.paymentDueMonthOffset)
        : '',
    notes: acc.notes ?? '',
  };
}

export default function AccountsPage({
  refreshKey,
  onChanged,
}: AccountsPageProps) {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [showInactive, setShowInactive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [form, setForm] = useState<AccountFormState>(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await api.listAccounts({ includeInactive: showInactive });
      setAccounts(list);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudieron cargar las cuentas.',
      );
    } finally {
      setLoading(false);
    }
  }, [showInactive]);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts, refreshKey]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (acc: Account) => {
    setEditing(acc);
    setForm(accountToForm(acc));
    setFormError(null);
    setModalOpen(true);
  };

  const handleToggleActive = async (acc: Account) => {
    setTogglingId(acc.id);
    setError(null);
    try {
      await api.updateAccount(acc.id, { isActive: !acc.isActive });
      onChanged();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo actualizar la cuenta.',
      );
    } finally {
      setTogglingId(null);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = form.name.trim();
    if (!trimmedName) {
      setFormError('El nombre es obligatorio.');
      return;
    }

    const isCreditCard = form.accountType === 'credit_card';

    let creditLimitNum: number | undefined;
    if (isCreditCard && form.creditLimit.trim() !== '') {
      creditLimitNum = Number(form.creditLimit);
      if (!Number.isFinite(creditLimitNum) || creditLimitNum < 0) {
        setFormError('El límite debe ser un número válido >= 0.');
        return;
      }
    }

    let closingDayNum: number | undefined;
    if (isCreditCard && form.statementClosingDay.trim() !== '') {
      closingDayNum = Number(form.statementClosingDay);
      if (
        !Number.isInteger(closingDayNum) ||
        closingDayNum < 1 ||
        closingDayNum > 31
      ) {
        setFormError('El día de cierre debe estar entre 1 y 31.');
        return;
      }
    }

    let dueDayNum: number | undefined;
    if (isCreditCard && form.paymentDueDay.trim() !== '') {
      dueDayNum = Number(form.paymentDueDay);
      if (!Number.isInteger(dueDayNum) || dueDayNum < 1 || dueDayNum > 31) {
        setFormError('El día de vencimiento debe estar entre 1 y 31.');
        return;
      }
    }

    let dueOffsetNum: number | undefined;
    if (isCreditCard && form.paymentDueMonthOffset.trim() !== '') {
      dueOffsetNum = Number(form.paymentDueMonthOffset);
      if (
        !Number.isInteger(dueOffsetNum) ||
        dueOffsetNum < 0 ||
        dueOffsetNum > 2
      ) {
        setFormError('El desfasaje de vencimiento debe ser 0, 1 o 2.');
        return;
      }
    }

    setSubmitting(true);
    setFormError(null);
    try {
      if (editing) {
        const payload: UpdateAccountInput = {
          name: trimmedName,
          institution: form.institution.trim() || null,
          includeInNetWorth: form.includeInNetWorth,
          notes: form.notes.trim() || null,
        };
        if (isCreditCard) {
          payload.creditLimit =
            form.creditLimit.trim() === '' ? null : creditLimitNum;
          payload.statementClosingDay =
            form.statementClosingDay.trim() === '' ? null : closingDayNum;
          payload.paymentDueDay =
            form.paymentDueDay.trim() === '' ? null : dueDayNum;
          payload.paymentDueMonthOffset =
            form.paymentDueMonthOffset.trim() === '' ? null : dueOffsetNum;
        }
        await api.updateAccount(editing.id, payload);
      } else {
        const payload: CreateAccountInput = {
          name: trimmedName,
          accountType: form.accountType,
          currencyCode: form.currencyCode,
          includeInNetWorth: form.includeInNetWorth,
        };
        const inst = form.institution.trim();
        if (inst) payload.institution = inst;

        if (form.openingBalance.trim() !== '') {
          const ob = Number(form.openingBalance);
          if (!Number.isFinite(ob)) {
            setFormError('El saldo inicial no es válido.');
            setSubmitting(false);
            return;
          }
          payload.openingBalance = ob;
        }
        if (form.openingBalanceDate.trim() !== '') {
          payload.openingBalanceDate = form.openingBalanceDate.trim();
        }
        const notes = form.notes.trim();
        if (notes) payload.notes = notes;

        if (isCreditCard) {
          if (creditLimitNum !== undefined) payload.creditLimit = creditLimitNum;
          if (closingDayNum !== undefined)
            payload.statementClosingDay = closingDayNum;
          if (dueDayNum !== undefined) payload.paymentDueDay = dueDayNum;
          if (dueOffsetNum !== undefined)
            payload.paymentDueMonthOffset = dueOffsetNum;
        }

        await api.createAccount(payload);
      }

      setModalOpen(false);
      setEditing(null);
      onChanged();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'No se pudo guardar la cuenta.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h1 className="text-base font-semibold text-gray-900 dark:text-white">
            Cuentas
          </h1>
          <span className="rounded-full bg-gray-200/80 px-2 py-0.5 text-xs font-medium text-gray-600 dark:bg-gray-700 dark:text-gray-300">
            {accounts.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowInactive((prev) => !prev)}
            aria-label={showInactive ? 'Ocultar inactivas' : 'Mostrar inactivas'}
            title={showInactive ? 'Ocultar inactivas' : 'Mostrar inactivas'}
            className={cn(
              'inline-flex h-9 w-9 items-center justify-center rounded-xl border transition-colors',
              showInactive
                ? 'border-blue-200 bg-blue-50 text-blue-600 dark:border-blue-800/60 dark:bg-blue-900/30 dark:text-blue-400'
                : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700',
            )}
          >
            {showInactive ? (
              <Eye className="h-4 w-4" />
            ) : (
              <EyeOff className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={openCreate}
            aria-label="Nueva cuenta"
            title="Nueva cuenta"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm transition-colors hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-800/60 dark:bg-rose-900/20 dark:text-rose-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800"
            />
          ))}
        </div>
      ) : accounts.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white px-4 py-12 text-center shadow-sm dark:border-gray-700 dark:bg-gray-800">
          <Wallet className="mx-auto mb-2 h-8 w-8 text-gray-300 dark:text-gray-600" />
          <p className="text-sm text-gray-500 dark:text-gray-400">
            No hay cuentas registradas.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {accounts.map((acc) => {
            const meta = ACCOUNT_TYPE_META[acc.accountType] ?? ACCOUNT_TYPE_META.other;
            const Icon = meta.icon;
            const isCard = acc.accountType === 'credit_card';
            const isForeign = acc.currencyCode !== acc.baseCurrencyCode;
            const numBal = Number(acc.balance);

            return (
              <article
                key={acc.id}
                className={cn(
                  'flex flex-col justify-between gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm transition-opacity dark:border-gray-700 dark:bg-gray-800',
                  !acc.isActive && 'opacity-60',
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={cn(
                        'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                        !acc.isActive
                          ? 'bg-gray-100 text-gray-400 dark:bg-gray-700 dark:text-gray-500'
                          : isCard
                            ? 'bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400'
                            : 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </span>

                    <div className="min-w-0">
                      <h2 className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                        {acc.name}
                      </h2>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold text-gray-600 dark:bg-gray-700 dark:text-gray-300">
                          {acc.currencyCode}
                        </span>
                        {acc.holderName && (
                          <span className="truncate rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
                            {acc.holderName}
                          </span>
                        )}
                        {!acc.isActive && (
                          <span className="rounded bg-gray-200 px-1.5 py-0.5 text-[10px] font-medium text-gray-600 dark:bg-gray-700 dark:text-gray-400">
                            Inactiva
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => openEdit(acc)}
                      aria-label="Editar cuenta"
                      title="Editar cuenta"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-blue-600 dark:hover:bg-gray-700 dark:hover:text-blue-400"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={togglingId === acc.id}
                      onClick={() => {
                        void handleToggleActive(acc);
                      }}
                      aria-label={acc.isActive ? 'Desactivar cuenta' : 'Activar cuenta'}
                      title={acc.isActive ? 'Desactivar cuenta' : 'Activar cuenta'}
                      className={cn(
                        'inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors disabled:opacity-50',
                        acc.isActive
                          ? 'text-gray-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-900/30 dark:hover:text-rose-400'
                          : 'text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-900/30',
                      )}
                    >
                      {togglingId === acc.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Power className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-end justify-between gap-2 border-t border-gray-100 pt-2.5 dark:border-gray-700/70">
                  <div className="min-w-0 text-[11px] text-gray-500 dark:text-gray-400">
                    {acc.institution && (
                      <div className="truncate">{acc.institution}</div>
                    )}
                    {isCard &&
                      (acc.statementClosingDay !== null ||
                        acc.paymentDueDay !== null) && (
                        <div>
                          {acc.statementClosingDay !== null &&
                            `Cierre ${acc.statementClosingDay}`}
                          {acc.statementClosingDay !== null &&
                            acc.paymentDueDay !== null &&
                            ' · '}
                          {acc.paymentDueDay !== null && `Vto ${acc.paymentDueDay}`}
                        </div>
                      )}
                    {!acc.includeInNetWorth && (
                      <span className="text-gray-400 dark:text-gray-500">
                        Fuera de patrimonio
                      </span>
                    )}
                  </div>

                  <div className="shrink-0 text-right">
                    <div
                      className={cn(
                        'text-base font-bold tabular-nums',
                        (isCard && numBal > 0) || numBal < 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-gray-900 dark:text-white',
                      )}
                    >
                      {formatMoney(acc.balance, acc.currencyCode)}
                    </div>
                    {isForeign && (
                      <div className="text-[11px] text-gray-500 tabular-nums dark:text-gray-400">
                        {acc.conversionStatus === 'missing_rate' ? (
                          <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400">
                            <AlertTriangle className="h-3 w-3" />
                            <span>Sin cotiz.</span>
                          </span>
                        ) : acc.balanceBase !== null ? (
                          <span>
                            ≈ {formatMoney(acc.balanceBase, acc.baseCurrencyCode)}
                          </span>
                        ) : null}
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <DrawerModal
        open={modalOpen}
        onClose={() => {
          if (!submitting) setModalOpen(false);
        }}
        title={editing ? 'Editar cuenta' : 'Nueva cuenta'}
      >
        <form
          onSubmit={(e) => {
            void handleSubmit(e);
          }}
          className="space-y-3.5"
        >
          {formError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-800/60 dark:bg-rose-900/20 dark:text-rose-300"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="acc-name"
              className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300"
            >
              Nombre
            </label>
            <input
              id="acc-name"
              type="text"
              required
              maxLength={100}
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="Ej: Itaú Pesos"
              className="block w-full rounded-xl border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
            />
          </div>

          {!editing && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="acc-type"
                  className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300"
                >
                  Tipo
                </label>
                <select
                  id="acc-type"
                  value={form.accountType}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      accountType: e.target.value as AccountType,
                    }))
                  }
                  className="block w-full rounded-xl border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                >
                  {ACCOUNT_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {ACCOUNT_TYPE_META[type].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="acc-currency"
                  className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300"
                >
                  Moneda
                </label>
                <select
                  id="acc-currency"
                  value={form.currencyCode}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      currencyCode: e.target.value as CurrencyCode,
                    }))
                  }
                  className="block w-full rounded-xl border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                >
                  {CURRENCIES.map((cur) => (
                    <option key={cur} value={cur}>
                      {cur}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="acc-institution"
              className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300"
            >
              Institución
            </label>
            <input
              id="acc-institution"
              type="text"
              maxLength={120}
              value={form.institution}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, institution: e.target.value }))
              }
              placeholder="Opcional"
              className="block w-full rounded-xl border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
            />
          </div>

          {!editing && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="acc-opening-balance"
                  className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300"
                >
                  Saldo inicial
                </label>
                <input
                  id="acc-opening-balance"
                  type="number"
                  step="0.01"
                  value={form.openingBalance}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      openingBalance: e.target.value,
                    }))
                  }
                  className="block w-full rounded-xl border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 tabular-nums focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="acc-opening-date"
                  className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300"
                >
                  Fecha saldo
                </label>
                <input
                  id="acc-opening-date"
                  type="date"
                  value={form.openingBalanceDate}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      openingBalanceDate: e.target.value,
                    }))
                  }
                  className="block w-full rounded-xl border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                />
              </div>
            </div>
          )}

          {form.accountType === 'credit_card' && (
            <div className="space-y-3 rounded-xl border border-rose-200/70 bg-rose-50/40 p-3 dark:border-rose-800/40 dark:bg-rose-900/10">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="acc-credit-limit"
                    className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300"
                  >
                    Límite
                  </label>
                  <input
                    id="acc-credit-limit"
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.creditLimit}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        creditLimit: e.target.value,
                      }))
                    }
                    placeholder="Opcional"
                    className="block w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 tabular-nums focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="acc-offset"
                    className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300"
                  >
                    Mes vto (+0/+1/+2)
                  </label>
                  <select
                    id="acc-offset"
                    value={form.paymentDueMonthOffset}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        paymentDueMonthOffset: e.target.value,
                      }))
                    }
                    className="block w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                  >
                    <option value="">Sin definir</option>
                    <option value="0">Mismo mes (0)</option>
                    <option value="1">Mes siguiente (+1)</option>
                    <option value="2">En 2 meses (+2)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="acc-closing-day"
                    className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300"
                  >
                    Día cierre
                  </label>
                  <input
                    id="acc-closing-day"
                    type="number"
                    min="1"
                    max="31"
                    step="1"
                    value={form.statementClosingDay}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        statementClosingDay: e.target.value,
                      }))
                    }
                    placeholder="1-31"
                    className="block w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 tabular-nums focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="acc-due-day"
                    className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300"
                  >
                    Día vencimiento
                  </label>
                  <input
                    id="acc-due-day"
                    type="number"
                    min="1"
                    max="31"
                    step="1"
                    value={form.paymentDueDay}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        paymentDueDay: e.target.value,
                      }))
                    }
                    placeholder="1-31"
                    className="block w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 tabular-nums focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
                  />
                </div>
              </div>
            </div>
          )}

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 dark:border-gray-700 dark:bg-gray-700/50">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-200">
              Incluir en patrimonio
            </span>
            <input
              type="checkbox"
              checked={form.includeInNetWorth}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  includeInNetWorth: e.target.checked,
                }))
              }
              className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700"
            />
          </label>

          <div>
            <label
              htmlFor="acc-notes"
              className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300"
            >
              Notas
            </label>
            <textarea
              id="acc-notes"
              rows={2}
              maxLength={5000}
              value={form.notes}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, notes: e.target.value }))
              }
              placeholder="Opcional"
              className="block w-full rounded-xl border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
            />
          </div>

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
            <span>{submitting ? 'Guardando...' : editing ? 'Guardar' : 'Crear'}</span>
          </button>
        </form>
      </DrawerModal>
    </div>
  );
}
