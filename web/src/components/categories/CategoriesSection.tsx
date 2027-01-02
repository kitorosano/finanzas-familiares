import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Eye,
  EyeOff,
  Hash,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import {
  TAG_COLORS,
  TAG_COLOR_BADGE_VARIANT,
  TAG_COLOR_SWATCH,
} from '../../lib/constants';
import { cn } from '../../lib/format';
import type { Category, CategoryType, Tag, TagColor } from '../../types/models';
import { Badge } from '../ui/Badge';
import { Card, CardHeader } from '../ui/Card';
import { ErrorAlert } from '../ui/ErrorAlert';
import { inputClass } from '../ui/FormFields';
import { IconButton } from '../ui/IconButton';
import { SwipeableRow } from '../ui/SwipeableRow';
import { CategoryFormModal } from './CategoryFormModal';

export interface CategoriesSectionProps {
  tags?: Tag[];
  refreshKey: number;
  onChanged: () => void;
  createTrigger?: number;
}

export function CategoriesSection({
  tags,
  refreshKey,
  onChanged,
  createTrigger,
}: CategoriesSectionProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [localTags, setLocalTags] = useState<Tag[]>(tags ?? []);
  const [showInactive, setShowInactive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<string | null>(
    null,
  );
  const [deletingCatId, setDeletingCatId] = useState<string | null>(null);
  const [togglingCatId, setTogglingCatId] = useState<string | null>(null);

  const [newTagName, setNewTagName] = useState('');
  const [newTagColor, setNewTagColor] = useState<TagColor>('blue');
  const [creatingTag, setCreatingTag] = useState(false);
  const [tagError, setTagError] = useState<string | null>(null);
  const [confirmDeleteTagId, setConfirmDeleteTagId] = useState<string | null>(
    null,
  );
  const [deletingTagId, setDeletingTagId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [defaultType, setDefaultType] = useState<CategoryType>('expense');
  const lastTriggerRef = useRef(createTrigger ?? 0);

  useEffect(() => {
    if (
      createTrigger &&
      createTrigger > 0 &&
      createTrigger !== lastTriggerRef.current
    ) {
      lastTriggerRef.current = createTrigger;
      setEditing(null);
      setDefaultType('expense');
      setModalOpen(true);
    }
  }, [createTrigger]);

  useEffect(() => {
    if (tags !== undefined) {
      setLocalTags(tags);
    }
  }, [tags]);

  useEffect(() => {
    if (tags !== undefined) return;
    let active = true;
    api
      .listTags()
      .then((list) => {
        if (active) setLocalTags(list);
      })
      .catch(() => {
        // Non-fatal
      });
    return () => {
      active = false;
    };
  }, [tags, refreshKey]);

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

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setDefaultType(cat.categoryType);
    setModalOpen(true);
  };

  const handleDeleteCategory = async (catId: string) => {
    setDeletingCatId(catId);
    setError(null);
    try {
      await api.deleteCategory(catId);
      setConfirmDeleteCatId(null);
      onChanged();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo eliminar la categoría.',
      );
      setConfirmDeleteCatId(null);
    } finally {
      setDeletingCatId(null);
    }
  };

  const handleToggleCategoryActive = async (cat: Category) => {
    setTogglingCatId(cat.id);
    setError(null);
    try {
      await api.updateCategory(cat.id, { isActive: !cat.isActive });
      onChanged();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo actualizar el estado de la categoría.',
      );
    } finally {
      setTogglingCatId(null);
    }
  };

  const handleCreateTag = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = newTagName.trim();
    if (!trimmed || creatingTag) return;

    setCreatingTag(true);
    setTagError(null);
    try {
      const created = await api.createTag({
        name: trimmed,
        color: newTagColor,
      });
      setLocalTags((prev) =>
        [...prev.filter((t) => t.id !== created.id), created].sort((a, b) =>
          a.name.localeCompare(b.name),
        ),
      );
      setNewTagName('');
      onChanged();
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

  const handleDeleteTag = async (tagId: string) => {
    setDeletingTagId(tagId);
    setTagError(null);
    try {
      await api.deleteTag(tagId);
      setLocalTags((prev) => prev.filter((t) => t.id !== tagId));
      setConfirmDeleteTagId(null);
      onChanged();
    } catch (err) {
      setTagError(
        err instanceof ApiError
          ? err.message
          : 'No se pudo eliminar la etiqueta.',
      );
    } finally {
      setDeletingTagId(null);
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
        />

        {items.length === 0 ? (
          <div className="px-4 py-6 text-center text-xs text-gray-500 dark:text-gray-400">
            Sin categorías.
          </div>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-700/70">
            {items.map((cat) => {
              const isConfirming = confirmDeleteCatId === cat.id;
              const isInteractive = !cat.isSystem && !isConfirming;
              return (
                <li key={cat.id}>
                  <SwipeableRow
                    disabled={cat.isSystem || isConfirming}
                    rightActions={
                      cat.isSystem
                        ? undefined
                        : [
                            {
                              id: 'toggle',
                              label: cat.isActive ? 'Desactivar' : 'Activar',
                              icon: cat.isActive ? EyeOff : Eye,
                              tone: cat.isActive ? 'warning' : 'success',
                              disabled: togglingCatId === cat.id,
                              onClick: () => {
                                void handleToggleCategoryActive(cat);
                              },
                            },
                            {
                              id: 'delete',
                              label: 'Eliminar',
                              icon: Trash2,
                              tone: 'danger',
                              onClick: () => setConfirmDeleteCatId(cat.id),
                            },
                          ]
                    }
                    className={cn(
                      !cat.isSystem && 'hover:bg-gray-50/80 dark:hover:bg-gray-700/40',
                      !cat.isActive && 'opacity-55',
                    )}
                  >
                    <div
                      role={isInteractive ? 'button' : undefined}
                      tabIndex={isInteractive ? 0 : undefined}
                      onClick={() => {
                        if (isInteractive) openEdit(cat);
                      }}
                      onKeyDown={(e) => {
                        if (!isInteractive) return;
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openEdit(cat);
                        }
                      }}
                      className={cn(
                        'flex items-center justify-between gap-2 px-4 py-2.5 transition-colors',
                        isInteractive &&
                          'cursor-pointer focus:outline-none focus-visible:bg-blue-50/50 dark:focus-visible:bg-blue-900/20',
                      )}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-medium text-gray-900 dark:text-white">
                            {cat.name}
                          </span>
                          {!cat.isActive && <Badge variant="neutral">Inactiva</Badge>}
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
                      ) : isConfirming ? (
                        <div
                          className="flex shrink-0 items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                            ¿Borrar?
                          </span>
                          <IconButton
                            label="Confirmar borrado"
                            variant="danger"
                            loading={deletingCatId === cat.id}
                            onClick={() => {
                              void handleDeleteCategory(cat.id);
                            }}
                          >
                            <Check className="h-3.5 w-3.5" />
                          </IconButton>
                          <IconButton
                            label="Cancelar"
                            onClick={() => setConfirmDeleteCatId(null)}
                          >
                            <X className="h-3.5 w-3.5" />
                          </IconButton>
                        </div>
                      ) : (
                        <div className="hidden shrink-0 items-center gap-0.5 md:flex">
                          <IconButton
                            label="Editar categoría"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEdit(cat);
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </IconButton>
                          <IconButton
                            label={cat.isActive ? 'Desactivar categoría' : 'Activar categoría'}
                            loading={togglingCatId === cat.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleToggleCategoryActive(cat);
                            }}
                          >
                            {cat.isActive ? (
                              <EyeOff className="h-3.5 w-3.5" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" />
                            )}
                          </IconButton>
                          <IconButton
                            label="Eliminar categoría"
                            variant="danger"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDeleteCatId(cat.id);
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </IconButton>
                        </div>
                      )}
                    </div>
                  </SwipeableRow>
                </li>
              );
            })}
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

      <Card>
        <CardHeader
          compact
          icon={Hash}
          iconClassName="h-4 w-4 text-blue-600 dark:text-blue-400"
          title="Etiquetas"
          count={localTags.length}
        />

        <div className="space-y-3 p-4">
          <form
            onSubmit={(e) => void handleCreateTag(e)}
            className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
          >
            <input
              type="text"
              maxLength={40}
              placeholder="Nueva etiqueta (ej: vacaciones)"
              aria-label="Nombre de nueva etiqueta"
              value={newTagName}
              onChange={(e) => {
                setNewTagName(e.target.value);
                if (tagError) setTagError(null);
              }}
              className={cn(inputClass, 'sm:flex-1')}
            />

            <div className="flex items-center justify-between gap-2 sm:justify-end">
              <div
                role="radiogroup"
                aria-label="Color de etiqueta"
                className="flex items-center gap-1.5"
              >
                {TAG_COLORS.map((color) => {
                  const selected = newTagColor === color;
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setNewTagColor(color)}
                      aria-label={`Color ${color}`}
                      aria-pressed={selected}
                      className={cn(
                        'h-6 w-6 rounded-full transition-transform focus:outline-none',
                        TAG_COLOR_SWATCH[color],
                        selected
                          ? 'scale-110 ring-2 ring-blue-500 ring-offset-2 dark:ring-offset-gray-800'
                          : 'opacity-75 hover:opacity-100',
                      )}
                    />
                  );
                })}
              </div>

              <button
                type="submit"
                disabled={creatingTag || !newTagName.trim()}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-50"
              >
                {creatingTag ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                <span>Crear</span>
              </button>
            </div>
          </form>

          {tagError && <ErrorAlert message={tagError} compact />}
        </div>

        {localTags.length === 0 ? (
          <div className="border-t border-gray-100 px-4 py-6 text-center text-xs text-gray-500 dark:border-gray-700/70 dark:text-gray-400">
            Aún no hay etiquetas. Creá una arriba para agrupar movimientos.
          </div>
        ) : (
          <ul className="divide-y divide-gray-100 border-t border-gray-100 dark:divide-gray-700/70 dark:border-gray-700/70">
            {localTags.map((tag) => {
              const confirming = confirmDeleteTagId === tag.id;
              return (
                <li
                  key={tag.id}
                  className="flex items-center justify-between gap-2 px-4 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Badge
                      variant={TAG_COLOR_BADGE_VARIANT[tag.color]}
                      className="text-xs"
                    >
                      #{tag.name}
                    </Badge>
                    <span className="truncate text-xs text-gray-500 tabular-nums dark:text-gray-400">
                      {tag.usageCount}{' '}
                      {tag.usageCount === 1 ? 'movimiento' : 'movimientos'}
                    </span>
                  </div>

                  {confirming ? (
                    <div className="flex shrink-0 items-center gap-1">
                      <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                        ¿Eliminar?
                      </span>
                      <IconButton
                        label="Confirmar eliminación"
                        variant="danger"
                        loading={deletingTagId === tag.id}
                        onClick={() => {
                          void handleDeleteTag(tag.id);
                        }}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </IconButton>
                      <IconButton
                        label="Cancelar eliminación"
                        onClick={() => setConfirmDeleteTagId(null)}
                      >
                        <X className="h-3.5 w-3.5" />
                      </IconButton>
                    </div>
                  ) : (
                    <IconButton
                      label={`Eliminar etiqueta #${tag.name}`}
                      variant="danger"
                      onClick={() => setConfirmDeleteTagId(tag.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </IconButton>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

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
