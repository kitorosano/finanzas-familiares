import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Clock,
  Hash,
  Info,
  Loader2,
  Plus,
} from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { TAG_COLOR_BADGE_VARIANT } from '../lib/constants';
import { accountOptionLabel, cn } from '../lib/format';
import {
  buildTransactionPayload,
  emptyTransactionForm,
  transactionToForm,
  type TransactionFormState,
} from '../lib/transactionForm';
import type {
  Account,
  Category,
  CurrencyCode,
  Tag,
  TagSummary,
  Transaction,
  TransactionType,
} from '../types/models';
import { DrawerModal } from './DrawerModal';
import { Badge } from './ui/Badge';
import { ErrorAlert } from './ui/ErrorAlert';
import { FormField, inputClass } from './ui/FormFields';
import { ModalFooter } from './ui/ModalFooter';
import { SegmentedControl } from './ui/SegmentedControl';

export interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  accounts: Account[];
  categories: Category[];
  tags?: Tag[];
  onTagCreated?: (tag: Tag) => void;
  baseCurrencyCode: CurrencyCode;
  initialTransaction?: Transaction | null;
  defaultType?: TransactionType;
  defaultAccountId?: string;
}

const TX_TYPE_TABS = [
  { id: 'expense' as const, label: 'Gasto', icon: ArrowUpRight, active: 'bg-rose-600 text-white shadow-sm' },
  { id: 'income' as const, label: 'Ingreso', icon: ArrowDownLeft, active: 'bg-emerald-600 text-white shadow-sm' },
  { id: 'transfer' as const, label: 'Transferencia', icon: ArrowLeftRight, active: 'bg-blue-600 text-white shadow-sm' },
];

export function TransactionModal({
  open,
  onClose,
  onSaved,
  accounts,
  categories,
  tags = [],
  onTagCreated,
  baseCurrencyCode,
  initialTransaction = null,
  defaultType = 'expense',
  defaultAccountId,
}: TransactionModalProps) {
  const isEditing = Boolean(initialTransaction);
  const isCreditCardPurchaseEdit = Boolean(
    isEditing && initialTransaction?.creditCardPurchaseId,
  );

  const [form, setForm] = useState<TransactionFormState>(() =>
    emptyTransactionForm({ accounts, categories, defaultType, defaultAccountId }),
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newTagName, setNewTagName] = useState('');
  const [creatingTag, setCreatingTag] = useState(false);
  const [tagError, setTagError] = useState<string | null>(null);
  const [createdTags, setCreatedTags] = useState<Tag[]>([]);

  const selectableTags = useMemo(() => {
    const map = new Map<string, TagSummary>();
    for (const tag of tags) {
      map.set(tag.id, tag);
    }
    for (const tag of createdTags) {
      map.set(tag.id, tag);
    }
    if (initialTransaction?.tags) {
      for (const tag of initialTransaction.tags) {
        if (!map.has(tag.id)) {
          map.set(tag.id, tag);
        }
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
  }, [tags, createdTags, initialTransaction]);

  const selectableAccounts = useMemo(() => {
    const active = accounts.filter((a) => a.isActive);
    if (
      initialTransaction &&
      !active.some((a) => a.id === initialTransaction.accountId)
    ) {
      const existing = accounts.find(
        (a) => a.id === initialTransaction.accountId,
      );
      if (existing) active.push(existing);
    }
    if (
      initialTransaction?.transferAccountId &&
      !active.some((a) => a.id === initialTransaction.transferAccountId)
    ) {
      const existingDest = accounts.find(
        (a) => a.id === initialTransaction.transferAccountId,
      );
      if (existingDest) active.push(existingDest);
    }
    return active;
  }, [accounts, initialTransaction]);

  const filteredCategories = useMemo(() => {
    if (form.txType === 'transfer') return [];
    const active = categories.filter(
      (c) => c.categoryType === form.txType && c.isActive,
    );
    if (
      initialTransaction?.categoryId &&
      !active.some((c) => c.id === initialTransaction.categoryId)
    ) {
      const existing = categories.find(
        (c) => c.id === initialTransaction.categoryId,
      );
      if (existing) active.push(existing);
    }
    return active;
  }, [categories, form.txType, initialTransaction]);

  const selectedAccount = useMemo(
    () => selectableAccounts.find((a) => a.id === form.accountId) ?? null,
    [selectableAccounts, form.accountId],
  );

  const destinationAccounts = useMemo(
    () => selectableAccounts.filter((a) => a.id !== form.accountId),
    [selectableAccounts, form.accountId],
  );

  const selectedDestAccount = useMemo(
    () =>
      destinationAccounts.find((a) => a.id === form.transferAccountId) ?? null,
    [destinationAccounts, form.transferAccountId],
  );

  const showSourceFx = Boolean(
    selectedAccount && selectedAccount.currencyCode !== baseCurrencyCode,
  );
  const showDestFx = Boolean(
    form.txType === 'transfer' &&
      selectedDestAccount &&
      selectedDestAccount.currencyCode !== baseCurrencyCode,
  );
  const isSameCurrencyTransfer = Boolean(
    selectedAccount &&
      selectedDestAccount &&
      selectedAccount.currencyCode === selectedDestAccount.currencyCode,
  );
  const showInstallments = Boolean(
    !isEditing &&
      form.txType === 'expense' &&
      selectedAccount?.accountType === 'credit_card',
  );

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSubmitting(false);
    setNewTagName('');
    setCreatingTag(false);
    setTagError(null);
    setCreatedTags([]);
    setForm(
      initialTransaction
        ? transactionToForm(initialTransaction, baseCurrencyCode)
        : emptyTransactionForm({
            accounts,
            categories,
            defaultType,
            defaultAccountId,
          }),
    );
  }, [
    open,
    initialTransaction,
    defaultType,
    defaultAccountId,
    accounts,
    categories,
    baseCurrencyCode,
  ]);

  const toggleTagId = (tagId: string) => {
    setForm((prev) => ({
      ...prev,
      tagIds: prev.tagIds.includes(tagId)
        ? prev.tagIds.filter((id) => id !== tagId)
        : [...prev.tagIds, tagId],
    }));
  };

  const handleQuickCreateTag = async () => {
    const trimmed = newTagName.trim();
    if (!trimmed || creatingTag) return;

    const existing = selectableTags.find(
      (t) => t.name.toLowerCase() === trimmed.toLowerCase(),
    );
    if (existing) {
      setForm((prev) => ({
        ...prev,
        tagIds: prev.tagIds.includes(existing.id)
          ? prev.tagIds
          : [...prev.tagIds, existing.id],
      }));
      setNewTagName('');
      setTagError(null);
      return;
    }

    setCreatingTag(true);
    setTagError(null);
    try {
      const created = await api.createTag({ name: trimmed });
      setCreatedTags((prev) => [...prev.filter((t) => t.id !== created.id), created]);
      onTagCreated?.(created);
      setForm((prev) => ({
        ...prev,
        tagIds: prev.tagIds.includes(created.id)
          ? prev.tagIds
          : [...prev.tagIds, created.id],
      }));
      setNewTagName('');
    } catch (err) {
      setTagError(
        err instanceof ApiError
          ? err.message
          : 'No se pudo crear la etiqueta.',
      );
    } finally {
      setCreatingTag(false);
    }
  };

  const handleTypeChange = (nextType: TransactionType) => {
    if (isEditing) return;
    setError(null);
    setForm((prev) => {
      if (nextType === 'transfer') {
        const destId =
          prev.transferAccountId && prev.transferAccountId !== prev.accountId
            ? prev.transferAccountId
            : (selectableAccounts.find((a) => a.id !== prev.accountId)?.id ??
              '');
        return {
          ...prev,
          txType: nextType,
          transferAccountId: destId,
          transferAmount: prev.transferAmountTouched
            ? prev.transferAmount
            : prev.amount,
        };
      }
      const nextCat = categories.find(
        (c) => c.categoryType === nextType && c.isActive,
      );
      return {
        ...prev,
        txType: nextType,
        categoryId: nextCat?.id ?? '',
      };
    });
  };

  const handleAmountChange = (value: string) => {
    if (isCreditCardPurchaseEdit) return;
    setForm((prev) => ({
      ...prev,
      amount: value,
      transferAmount:
        prev.txType === 'transfer' &&
        !prev.transferAmountTouched &&
        (!selectedDestAccount || isSameCurrencyTransfer)
          ? value
          : prev.transferAmount,
    }));
  };

  const handleAccountChange = (nextId: string) => {
    if (isCreditCardPurchaseEdit) return;
    setForm((prev) => ({
      ...prev,
      accountId: nextId,
      transferAccountId:
        prev.txType === 'transfer' && prev.transferAccountId === nextId
          ? (selectableAccounts.find((a) => a.id !== nextId)?.id ?? '')
          : prev.transferAccountId,
    }));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    const built = buildTransactionPayload({
      form,
      initialTransaction,
      showSourceFx,
      showDestFx,
      isSameCurrencyTransfer,
      showInstallments,
    });
    if ('error' in built) {
      setError(built.error);
      return;
    }

    setSubmitting(true);
    try {
      if (initialTransaction && 'updatePayload' in built) {
        await api.updateTransaction(initialTransaction.id, built.updatePayload);
      } else if ('createPayload' in built) {
        await api.createTransaction(built.createPayload);
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'No se pudo guardar el movimiento.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DrawerModal
      open={open}
      onClose={onClose}
      title={
        isEditing
          ? form.txType === 'income'
            ? 'Editar ingreso'
            : form.txType === 'transfer'
              ? 'Editar transferencia'
              : 'Editar gasto'
          : 'Nuevo movimiento'
      }
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {!isEditing && (
          <SegmentedControl<TransactionType>
            value={form.txType}
            onChange={handleTypeChange}
            options={TX_TYPE_TABS.map((item) => ({
              id: item.id,
              label: item.label,
              icon: item.icon,
              activeClassName: item.active,
            }))}
          />
        )}

        {isCreditCardPurchaseEdit && (
          <div className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800 dark:border-blue-800/60 dark:bg-blue-900/20 dark:text-blue-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Compra con tarjeta: solo podés editar categoría, descripción,
              notas y etiquetas. Para corregir monto, fecha o cuotas, anulá el
              movimiento y volvelo a registrar.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField
            htmlFor="tx-amount"
            label={`Monto${selectedAccount ? ` (${selectedAccount.currencyCode})` : ''}`}
          >
            <input
              id="tx-amount"
              type="text"
              inputMode="decimal"
              required
              disabled={isCreditCardPurchaseEdit}
              autoFocus={!isEditing}
              placeholder="0.00"
              value={form.amount}
              onChange={(e) => handleAmountChange(e.target.value)}
              className={cn(
                inputClass,
                'py-2.5 text-base font-semibold tabular-nums disabled:opacity-60 disabled:cursor-not-allowed',
              )}
            />
          </FormField>

          <FormField htmlFor="tx-date" label="Fecha">
            <input
              id="tx-date"
              type="date"
              required
              disabled={isCreditCardPurchaseEdit}
              value={form.occurredDate}
              onChange={(e) => {
                if (isCreditCardPurchaseEdit) return;
                setForm((prev) => ({ ...prev, occurredDate: e.target.value }));
              }}
              className={cn(
                inputClass,
                'py-2.5 disabled:opacity-60 disabled:cursor-not-allowed',
              )}
            />
          </FormField>
        </div>

        <FormField
          htmlFor="tx-account"
          label={form.txType === 'transfer' ? 'Cuenta origen' : 'Cuenta'}
        >
          <select
            id="tx-account"
            required
            disabled={isCreditCardPurchaseEdit}
            value={form.accountId}
            onChange={(e) => handleAccountChange(e.target.value)}
            className={cn(
              inputClass,
              'py-2.5 disabled:opacity-60 disabled:cursor-not-allowed',
            )}
          >
            <option value="">Seleccionar...</option>
            {selectableAccounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {accountOptionLabel(acc)}
              </option>
            ))}
          </select>
        </FormField>

        {form.txType === 'transfer' ? (
          <>
            <FormField htmlFor="tx-dest-account" label="Cuenta destino">
              <select
                id="tx-dest-account"
                required
                value={form.transferAccountId}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    transferAccountId: e.target.value,
                  }))
                }
                className={cn(inputClass, 'py-2.5')}
              >
                <option value="">Seleccionar...</option>
                {destinationAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {accountOptionLabel(acc)}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              htmlFor="tx-transfer-amount"
              label={`Monto destino${selectedDestAccount ? ` (${selectedDestAccount.currencyCode})` : ''}`}
            >
              <input
                id="tx-transfer-amount"
                type="text"
                inputMode="decimal"
                required
                placeholder="0.00"
                value={form.transferAmount}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    transferAmountTouched: true,
                    transferAmount: e.target.value,
                  }))
                }
                className={cn(inputClass, 'py-2.5 tabular-nums')}
              />
            </FormField>
          </>
        ) : (
          <FormField htmlFor="tx-category" label="Categoría">
            <select
              id="tx-category"
              required
              value={form.categoryId}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, categoryId: e.target.value }))
              }
              className={cn(inputClass, 'py-2.5')}
            >
              <option value="">Seleccionar...</option>
              {filteredCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.parentName ? `${cat.parentName} › ${cat.name}` : cat.name}
                </option>
              ))}
            </select>
          </FormField>
        )}

        {(showSourceFx ||
          showDestFx ||
          showInstallments ||
          isCreditCardPurchaseEdit) && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {showSourceFx && (
              <FormField
                htmlFor="tx-fx"
                label={`TC a ${baseCurrencyCode} (opcional)`}
              >
                <input
                  id="tx-fx"
                  type="text"
                  inputMode="decimal"
                  disabled={isCreditCardPurchaseEdit}
                  placeholder="Automático"
                  value={form.exchangeRateToBase}
                  onChange={(e) => {
                    if (isCreditCardPurchaseEdit) return;
                    setForm((prev) => ({
                      ...prev,
                      exchangeRateToBase: e.target.value,
                    }));
                  }}
                  className={cn(
                    inputClass,
                    'py-2.5 tabular-nums disabled:opacity-60 disabled:cursor-not-allowed',
                  )}
                />
              </FormField>
            )}

            {showDestFx && (
              <FormField
                htmlFor="tx-dest-fx"
                label={`TC destino a ${baseCurrencyCode} (opcional)`}
              >
                <input
                  id="tx-dest-fx"
                  type="text"
                  inputMode="decimal"
                  placeholder="Automático"
                  value={form.transferExchangeRateToBase}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      transferExchangeRateToBase: e.target.value,
                    }))
                  }
                  className={cn(inputClass, 'py-2.5 tabular-nums')}
                />
              </FormField>
            )}

            {(showInstallments || isCreditCardPurchaseEdit) && (
              <FormField htmlFor="tx-installments" label="Cuotas">
                <input
                  id="tx-installments"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={3}
                  disabled={isCreditCardPurchaseEdit}
                  value={
                    isCreditCardPurchaseEdit
                      ? String(initialTransaction?.installmentsCount ?? 1)
                      : form.installmentsCount
                  }
                  onChange={(e) => {
                    if (isCreditCardPurchaseEdit) return;
                    const digitsOnly = e.target.value
                      .replace(/\D/g, '')
                      .slice(0, 3);
                    setForm((prev) => ({
                      ...prev,
                      installmentsCount: digitsOnly,
                    }));
                  }}
                  className={cn(
                    inputClass,
                    'py-2.5 tabular-nums disabled:opacity-60 disabled:cursor-not-allowed',
                  )}
                />
              </FormField>
            )}
          </div>
        )}

        <FormField htmlFor="tx-desc" label="Descripción">
          <input
            id="tx-desc"
            type="text"
            maxLength={1000}
            placeholder="Ej: Supermercado"
            value={form.description}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, description: e.target.value }))
            }
            className={cn(inputClass, 'py-2.5')}
          />
        </FormField>

        <div>
          <span className="mb-1.5 flex items-center gap-1 text-xs font-medium text-gray-700 dark:text-gray-300">
            <Hash className="h-3.5 w-3.5 text-gray-400" />
            <span>Etiquetas</span>
          </span>

          {selectableTags.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {selectableTags.map((tag) => {
                const selected = form.tagIds.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => toggleTagId(tag.id)}
                    aria-pressed={selected}
                    className={cn(
                      'rounded-full transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/40',
                      selected && 'ring-2 ring-blue-500/50',
                    )}
                  >
                    {selected ? (
                      <Badge
                        variant={TAG_COLOR_BADGE_VARIANT[tag.color]}
                        className="gap-1 px-2.5 py-1 text-xs"
                      >
                        <Check className="h-3 w-3" />
                        <span>#{tag.name}</span>
                      </Badge>
                    ) : (
                      <span className="inline-flex items-center rounded-full border border-gray-200 bg-gray-50 px-2.5 py-1 text-xs font-medium text-gray-600 transition-colors hover:bg-gray-100 dark:border-gray-600 dark:bg-gray-700/60 dark:text-gray-300 dark:hover:bg-gray-700">
                        #{tag.name}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <input
              id="tx-new-tag"
              type="text"
              maxLength={40}
              placeholder="+ Nueva etiqueta"
              aria-label="Nueva etiqueta"
              value={newTagName}
              onChange={(e) => {
                setNewTagName(e.target.value);
                if (tagError) setTagError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleQuickCreateTag();
                }
              }}
              className={cn(inputClass, 'py-1.5')}
            />
            <button
              type="button"
              onClick={() => {
                void handleQuickCreateTag();
              }}
              disabled={creatingTag || !newTagName.trim()}
              aria-label="Crear etiqueta"
              title="Crear etiqueta"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              {creatingTag ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
            </button>
          </div>

          {tagError && (
            <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
              {tagError}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex rounded-lg border border-gray-200 bg-gray-50 p-0.5 dark:border-gray-600 dark:bg-gray-700/60">
            <button
              type="button"
              disabled={isCreditCardPurchaseEdit}
              onClick={() => {
                if (isCreditCardPurchaseEdit) return;
                setForm((prev) => ({ ...prev, status: 'posted' }));
              }}
              className={cn(
                'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed',
                form.status === 'posted'
                  ? 'bg-white text-emerald-700 shadow-sm dark:bg-gray-800 dark:text-emerald-400'
                  : 'text-gray-500 dark:text-gray-400',
              )}
            >
              <Check className="h-3.5 w-3.5" />
              Confirmado
            </button>
            <button
              type="button"
              disabled={isCreditCardPurchaseEdit}
              onClick={() => {
                if (isCreditCardPurchaseEdit) return;
                setForm((prev) => ({ ...prev, status: 'pending' }));
              }}
              className={cn(
                'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed',
                form.status === 'pending'
                  ? 'bg-white text-amber-700 shadow-sm dark:bg-gray-800 dark:text-amber-400'
                  : 'text-gray-500 dark:text-gray-400',
              )}
            >
              <Clock className="h-3.5 w-3.5" />
              Pendiente
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              setForm((prev) => ({ ...prev, showNotes: !prev.showNotes }))
            }
            className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            {form.showNotes ? 'Ocultar nota' : '+ Nota'}
          </button>
        </div>

        {form.showNotes && (
          <textarea
            id="tx-notes"
            rows={2}
            maxLength={5000}
            placeholder="Nota opcional..."
            value={form.notes}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, notes: e.target.value }))
            }
            className={cn(inputClass, 'py-2.5')}
          />
        )}

        {error && <ErrorAlert message={error} compact />}

        <ModalFooter
          onCancel={onClose}
          submitLabel={isEditing ? 'Guardar' : 'Registrar'}
          submittingLabel="Guardando..."
          submitting={submitting}
        />
      </form>
    </DrawerModal>
  );
}
