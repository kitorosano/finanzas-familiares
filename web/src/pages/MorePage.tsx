import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  Coins,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Power,
  Tag,
} from 'lucide-react';
import { DrawerModal } from '../components/DrawerModal';
import {
  api,
  type Category,
  type CategoryType,
  type CurrencyCode,
  type ExchangeRate,
} from '../lib/api';
import { cn, formatDate, formatDateInput } from '../lib/format';

export interface MorePageProps {
  refreshKey: number;
  onChanged: () => void;
}

type MoreTab = 'categories' | 'rates';

const CURRENCIES: CurrencyCode[] = ['UYU', 'USD', 'ARS', 'BRL'];
const RATES_PAGE_SIZE = 30;

function formatRateValue(raw: string): string {
  const num = Number(raw);
  if (!Number.isFinite(num)) return raw;
  return new Intl.NumberFormat('es-UY', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(num);
}

export default function MorePage({ refreshKey, onChanged }: MorePageProps) {
  const [activeTab, setActiveTab] = useState<MoreTab>('categories');

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="Configuración"
        className="grid grid-cols-2 gap-1 rounded-xl border border-gray-200 bg-white p-1 shadow-sm dark:border-gray-700 dark:bg-gray-800"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'categories'}
          onClick={() => setActiveTab('categories')}
          className={cn(
            'inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
            activeTab === 'categories'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700',
          )}
        >
          <Tag className="h-4 w-4" />
          <span>Categorías</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'rates'}
          onClick={() => setActiveTab('rates')}
          className={cn(
            'inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
            activeTab === 'rates'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700',
          )}
        >
          <Coins className="h-4 w-4" />
          <span>Cotizaciones</span>
        </button>
      </div>

      {activeTab === 'categories' ? (
        <CategoriesSection refreshKey={refreshKey} onChanged={onChanged} />
      ) : (
        <ExchangeRatesSection refreshKey={refreshKey} onChanged={onChanged} />
      )}
    </div>
  );
}

interface SectionProps {
  refreshKey: number;
  onChanged: () => void;
}

function CategoriesSection({ refreshKey, onChanged }: SectionProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [showInactive, setShowInactive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [categoryType, setCategoryType] = useState<CategoryType>('expense');
  const [parentId, setParentId] = useState('');
  const [sortOrder, setSortOrder] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await api.listCategories({ includeInactive: showInactive });
      setCategories(list);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar las categorías.',
      );
    } finally {
      setLoading(false);
    }
  }, [showInactive]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories, refreshKey]);

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.categoryType === 'expense'),
    [categories],
  );
  const incomeCategories = useMemo(
    () => categories.filter((c) => c.categoryType === 'income'),
    [categories],
  );

  const parentOptions = useMemo(() => {
    return categories.filter(
      (c) =>
        c.isActive &&
        c.categoryType === categoryType &&
        c.id !== editing?.id &&
        c.parentId === null,
    );
  }, [categories, categoryType, editing?.id]);

  const openCreate = (defaultType: CategoryType = 'expense') => {
    setEditing(null);
    setName('');
    setCategoryType(defaultType);
    setParentId('');
    setSortOrder('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setName(cat.name);
    setCategoryType(cat.categoryType);
    setParentId(cat.parentId ?? '');
    setSortOrder(String(cat.sortOrder));
    setFormError(null);
    setModalOpen(true);
  };

  const handleToggleActive = async (cat: Category) => {
    setTogglingId(cat.id);
    setError(null);
    try {
      await api.updateCategory(cat.id, { isActive: !cat.isActive });
      onChanged();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo actualizar la categoría.',
      );
    } finally {
      setTogglingId(null);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setFormError('El nombre es obligatorio.');
      return;
    }

    let sortNum: number | undefined;
    if (sortOrder.trim() !== '') {
      sortNum = Number(sortOrder);
      if (!Number.isInteger(sortNum)) {
        setFormError('El orden debe ser un número entero.');
        return;
      }
    }

    setSubmitting(true);
    setFormError(null);
    try {
      if (editing) {
        await api.updateCategory(editing.id, {
          name: trimmed,
          parentId: parentId || null,
          ...(sortNum !== undefined ? { sortOrder: sortNum } : {}),
        });
      } else {
        await api.createCategory({
          name: trimmed,
          categoryType,
          ...(parentId ? { parentId } : {}),
          ...(sortNum !== undefined ? { sortOrder: sortNum } : {}),
        });
      }
      setModalOpen(false);
      setEditing(null);
      onChanged();
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar la categoría.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const renderGroup = (
    title: string,
    items: Category[],
    type: CategoryType,
  ) => {
    const isExpense = type === 'expense';
    return (
      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
        <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2.5 dark:border-gray-700/70">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                'inline-flex h-6 w-6 items-center justify-center rounded-lg',
                isExpense
                  ? 'bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400'
                  : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400',
              )}
            >
              {isExpense ? (
                <ArrowUpRight className="h-3.5 w-3.5" />
              ) : (
                <ArrowDownLeft className="h-3.5 w-3.5" />
              )}
            </span>
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
              {title}
            </h2>
            <span className="rounded-full bg-gray-100 px-1.5 py-0.5 text-[11px] font-medium text-gray-600 dark:bg-gray-700 dark:text-gray-300">
              {items.length}
            </span>
          </div>
          <button
            type="button"
            onClick={() => openCreate(type)}
            aria-label={`Nueva categoría de ${title.toLowerCase()}`}
            title={`Nueva categoría de ${title.toLowerCase()}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-blue-600 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-blue-400"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="px-4 py-6 text-center text-xs text-gray-500 dark:text-gray-400">
            Sin categorías.
          </div>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-700/70">
            {items.map((cat) => (
              <li
                key={cat.id}
                className={cn(
                  'flex items-center justify-between gap-2 px-4 py-2.5',
                  !cat.isActive && 'opacity-55',
                )}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-medium text-gray-900 dark:text-white">
                      {cat.name}
                    </span>
                    {!cat.isActive && (
                      <span className="rounded bg-gray-200 px-1.5 py-0.5 text-[10px] font-medium text-gray-600 dark:bg-gray-700 dark:text-gray-400">
                        Inactiva
                      </span>
                    )}
                  </div>
                  {cat.parentName && (
                    <div className="text-[11px] text-gray-500 dark:text-gray-400">
                      {cat.parentName}
                    </div>
                  )}
                </div>

                {cat.isSystem ? (
                  <span
                    title="Categoría del sistema (solo lectura)"
                    aria-label="Categoría del sistema"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-400 dark:text-gray-500"
                  >
                    <Lock className="h-3.5 w-3.5" />
                  </span>
                ) : (
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => openEdit(cat)}
                      aria-label="Editar categoría"
                      title="Editar categoría"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-blue-600 dark:hover:bg-gray-700 dark:hover:text-blue-400"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={togglingId === cat.id}
                      onClick={() => {
                        void handleToggleActive(cat);
                      }}
                      aria-label={
                        cat.isActive ? 'Desactivar categoría' : 'Activar categoría'
                      }
                      title={
                        cat.isActive ? 'Desactivar categoría' : 'Activar categoría'
                      }
                      className={cn(
                        'inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors disabled:opacity-50',
                        cat.isActive
                          ? 'text-gray-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-900/30 dark:hover:text-rose-400'
                          : 'text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-900/30',
                      )}
                    >
                      {togglingId === cat.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Power className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  };

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-end gap-1.5">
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
          onClick={() => openCreate('expense')}
          aria-label="Nueva categoría"
          title="Nueva categoría"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
        </button>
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
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="h-56 animate-pulse rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800" />
          <div className="h-56 animate-pulse rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {renderGroup('Gastos', expenseCategories, 'expense')}
          {renderGroup('Ingresos', incomeCategories, 'income')}
        </div>
      )}

      <DrawerModal
        open={modalOpen}
        onClose={() => {
          if (!submitting) setModalOpen(false);
        }}
        title={editing ? 'Editar categoría' : 'Nueva categoría'}
        size="sm"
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

          {!editing && (
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-gray-100 p-1 dark:bg-gray-700/60">
              <button
                type="button"
                onClick={() => {
                  setCategoryType('expense');
                  setParentId('');
                }}
                className={cn(
                  'rounded-lg py-1.5 text-xs font-semibold transition-colors',
                  categoryType === 'expense'
                    ? 'bg-white text-rose-600 shadow-sm dark:bg-gray-800 dark:text-rose-400'
                    : 'text-gray-600 dark:text-gray-300',
                )}
              >
                Gasto
              </button>
              <button
                type="button"
                onClick={() => {
                  setCategoryType('income');
                  setParentId('');
                }}
                className={cn(
                  'rounded-lg py-1.5 text-xs font-semibold transition-colors',
                  categoryType === 'income'
                    ? 'bg-white text-emerald-600 shadow-sm dark:bg-gray-800 dark:text-emerald-400'
                    : 'text-gray-600 dark:text-gray-300',
                )}
              >
                Ingreso
              </button>
            </div>
          )}

          <div>
            <label
              htmlFor="cat-name"
              className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300"
            >
              Nombre
            </label>
            <input
              id="cat-name"
              type="text"
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Supermercado"
              className="block w-full rounded-xl border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label
                htmlFor="cat-parent"
                className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300"
              >
                Padre
              </label>
              <select
                id="cat-parent"
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
                className="block w-full rounded-xl border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
              >
                <option value="">Ninguna</option>
                {parentOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="cat-sort"
                className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300"
              >
                Orden
              </label>
              <input
                id="cat-sort"
                type="number"
                step="1"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                placeholder="0"
                className="block w-full rounded-xl border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 tabular-nums focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
              />
            </div>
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

function ExchangeRatesSection({ refreshKey, onChanged }: SectionProps) {
  const [rates, setRates] = useState<ExchangeRate[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ExchangeRate | null>(null);
  const [fromCurrency, setFromCurrency] = useState<CurrencyCode>('USD');
  const [toCurrency, setToCurrency] = useState<CurrencyCode>('UYU');
  const [effectiveDate, setEffectiveDate] = useState(formatDateInput());
  const [rateValue, setRateValue] = useState('');
  const [source, setSource] = useState('BCU');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fetchRates = useCallback(async (nextOffset: number, append: boolean) => {
    if (append) {
      setLoadingMore(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const res = await api.listExchangeRates({
        limit: RATES_PAGE_SIZE,
        offset: nextOffset,
      });
      setTotal(res.pagination.total);
      setOffset(nextOffset + res.data.length);
      setRates((prev) => (append ? [...prev, ...res.data] : res.data));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar las cotizaciones.',
      );
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    void fetchRates(0, false);
  }, [fetchRates, refreshKey]);

  const openCreate = () => {
    setEditing(null);
    setFromCurrency('USD');
    setToCurrency('UYU');
    setEffectiveDate(formatDateInput());
    setRateValue('');
    setSource('BCU');
    setNotes('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (item: ExchangeRate) => {
    setEditing(item);
    setFromCurrency(item.fromCurrencyCode);
    setToCurrency(item.toCurrencyCode);
    setEffectiveDate(formatDateInput(item.effectiveDate));
    setRateValue(item.rate);
    setSource(item.source ?? '');
    setNotes(item.notes ?? '');
    setFormError(null);
    setModalOpen(true);
  };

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
      setModalOpen(false);
      setEditing(null);
      onChanged();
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

  const hasMore = offset < total;

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
          {total} {total === 1 ? 'registro' : 'registros'}
        </span>

        <button
          type="button"
          onClick={openCreate}
          aria-label="Nueva cotización"
          title="Nueva cotización"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
        </button>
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

      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
        {loading ? (
          <div className="divide-y divide-gray-100 dark:divide-gray-700/70">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between px-4 py-3"
              >
                <div className="h-4 w-32 animate-pulse rounded bg-gray-100 dark:bg-gray-700" />
                <div className="h-4 w-20 animate-pulse rounded bg-gray-100 dark:bg-gray-700" />
              </div>
            ))}
          </div>
        ) : rates.length === 0 ? (
          <div className="px-4 py-12 text-center">
            <Coins className="mx-auto mb-2 h-8 w-8 text-gray-300 dark:text-gray-600" />
            <p className="text-sm text-gray-500 dark:text-gray-400">
              No hay cotizaciones registradas.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-700/70">
            {rates.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-gray-900 dark:text-white">
                    <span>{item.fromCurrencyCode}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-gray-400" />
                    <span>{item.toCurrencyCode}</span>
                    {item.source && (
                      <span className="ml-1 rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-600 dark:bg-gray-700 dark:text-gray-300">
                        {item.source}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                    {formatDate(item.effectiveDate)}
                    {item.notes ? ` · ${item.notes}` : ''}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-sm font-bold text-gray-900 tabular-nums dark:text-white">
                    {formatRateValue(item.rate)}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    aria-label="Editar cotización"
                    title="Editar cotización"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-blue-600 dark:hover:bg-gray-700 dark:hover:text-blue-400"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {hasMore && !loading && (
        <div className="flex justify-center">
          <button
            type="button"
            disabled={loadingMore}
            onClick={() => {
              void fetchRates(offset, true);
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2 text-xs font-semibold text-gray-700 shadow-sm hover:bg-gray-50 disabled:opacity-60 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
          >
            {loadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>
              Cargar más ({offset} / {total})
            </span>
          </button>
        </div>
      )}

      <DrawerModal
        open={modalOpen}
        onClose={() => {
          if (!submitting) setModalOpen(false);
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
          {formError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-800/60 dark:bg-rose-900/20 dark:text-rose-300"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="rate-from"
                className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300"
              >
                Desde
              </label>
              <select
                id="rate-from"
                value={fromCurrency}
                onChange={(e) =>
                  setFromCurrency(e.target.value as CurrencyCode)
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

            <div>
              <label
                htmlFor="rate-to"
                className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300"
              >
                Hacia
              </label>
              <select
                id="rate-to"
                value={toCurrency}
                onChange={(e) => setToCurrency(e.target.value as CurrencyCode)}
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

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="rate-date"
                className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300"
              >
                Fecha
              </label>
              <input
                id="rate-date"
                type="date"
                required
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                className="block w-full rounded-xl border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="rate-value"
                className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300"
              >
                Valor
              </label>
              <input
                id="rate-value"
                type="number"
                required
                step="0.0001"
                min="0.0001"
                value={rateValue}
                onChange={(e) => setRateValue(e.target.value)}
                placeholder="42.50"
                className="block w-full rounded-xl border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 tabular-nums focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="rate-source"
              className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300"
            >
              Fuente
            </label>
            <input
              id="rate-source"
              type="text"
              required
              maxLength={100}
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="BCU, BROU, Manual"
              className="block w-full rounded-xl border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="rate-notes"
              className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300"
            >
              Notas
            </label>
            <input
              id="rate-notes"
              type="text"
              maxLength={5000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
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
