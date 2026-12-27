import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Eye,
  EyeOff,
  Lock,
  Pencil,
  Plus,
  Power,
} from 'lucide-react';
import { api } from '../../lib/api';
import { cn } from '../../lib/format';
import type { Category, CategoryType } from '../../types/models';
import { Card, CardHeader } from '../ui/Card';
import { ErrorAlert } from '../ui/ErrorAlert';
import { IconButton } from '../ui/IconButton';
import { CategoryFormModal } from './CategoryFormModal';

export interface CategoriesSectionProps {
  refreshKey: number;
  onChanged: () => void;
}

export function CategoriesSection({
  refreshKey,
  onChanged,
}: CategoriesSectionProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [showInactive, setShowInactive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [defaultType, setDefaultType] = useState<CategoryType>('expense');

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

  const openCreate = (type: CategoryType = 'expense') => {
    setEditing(null);
    setDefaultType(type);
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setDefaultType(cat.categoryType);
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

  const renderGroup = (
    title: string,
    items: Category[],
    type: CategoryType,
  ) => {
    const isExpense = type === 'expense';
    return (
      <Card>
        <CardHeader
          compact
          icon={isExpense ? ArrowUpRight : ArrowDownLeft}
          iconClassName={cn(
            'h-4 w-4 rounded-lg p-0.5 box-content',
            isExpense
              ? 'bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400'
              : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400',
          )}
          title={title}
          count={items.length}
          action={
            <IconButton
              label={`Nueva categoría de ${title.toLowerCase()}`}
              onClick={() => openCreate(type)}
            >
              <Plus className="h-4 w-4" />
            </IconButton>
          }
        />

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
                    <IconButton
                      label="Editar categoría"
                      onClick={() => openEdit(cat)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </IconButton>
                    <IconButton
                      label={
                        cat.isActive
                          ? 'Desactivar categoría'
                          : 'Activar categoría'
                      }
                      variant={cat.isActive ? 'danger' : 'success'}
                      loading={togglingId === cat.id}
                      onClick={() => {
                        void handleToggleActive(cat);
                      }}
                    >
                      <Power className="h-3.5 w-3.5" />
                    </IconButton>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    );
  };

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-end gap-1.5">
        <IconButton
          label={showInactive ? 'Ocultar inactivas' : 'Mostrar inactivas'}
          variant="outline"
          size="md"
          active={showInactive}
          onClick={() => setShowInactive((prev) => !prev)}
        >
          {showInactive ? (
            <Eye className="h-4 w-4" />
          ) : (
            <EyeOff className="h-4 w-4" />
          )}
        </IconButton>

        <IconButton
          label="Nueva categoría"
          variant="primary"
          size="md"
          onClick={() => openCreate('expense')}
        >
          <Plus className="h-4 w-4" />
        </IconButton>
      </div>

      {error && <ErrorAlert message={error} />}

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

      <CategoryFormModal
        open={modalOpen}
        editing={editing}
        defaultType={defaultType}
        categories={categories}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        onSaved={onChanged}
      />
    </div>
  );
}
