import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Hash,
  Lock,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { TAG_COLOR_BADGE_VARIANT } from '../../lib/constants';
import { cn } from '../../lib/format';
import type { Category, CategoryType, Tag } from '../../types/models';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';
import { ErrorAlert } from '../ui/ErrorAlert';
import { IconButton } from '../ui/IconButton';
import { SwipeableRow } from '../ui/SwipeableRow';
import {
  CategoryFormModal,
  type CategoryModalTab,
} from './CategoryFormModal';

export interface CategoriesSectionProps {
  tags?: Tag[];
  refreshKey: number;
  onChanged: () => void;
  createTrigger?: number;
}

type AccordionKey = 'expense' | 'income' | 'tags';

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

  const [tagError, setTagError] = useState<string | null>(null);
  const [confirmDeleteTagId, setConfirmDeleteTagId] = useState<string | null>(
    null,
  );
  const [deletingTagId, setDeletingTagId] = useState<string | null>(null);

  const [openSections, setOpenSections] = useState<Record<AccordionKey, boolean>>({
    expense: true,
    income: false,
    tags: false,
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [editingTag, setEditingTag] = useState<Tag | null>(null);
  const [defaultTab, setDefaultTab] = useState<CategoryModalTab>('expense');
  const lastTriggerRef = useRef(createTrigger ?? 0);

  useEffect(() => {
    if (
      createTrigger &&
      createTrigger > 0 &&
      createTrigger !== lastTriggerRef.current
    ) {
      lastTriggerRef.current = createTrigger;
      setEditing(null);
      setEditingTag(null);
      setDefaultTab('expense');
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

  const toggleSection = (key: AccordionKey) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const openEdit = (cat: Category) => {
    setEditingTag(null);
    setEditing(cat);
    setDefaultTab(cat.categoryType);
    setModalOpen(true);
  };

  const openEditTag = (tag: Tag) => {
    setEditing(null);
    setEditingTag(tag);
    setDefaultTab('tag');
    setModalOpen(true);
  };

  const handleTagSaved = (saved: Tag) => {
    setLocalTags((prev) =>
      [...prev.filter((t) => t.id !== saved.id), saved].sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
    );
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
      setConfirmDeleteTagId(null);
    } finally {
      setDeletingTagId(null);
    }
  };

  const renderAccordionHeader = (params: {
    sectionKey: AccordionKey;
    title: string;
    count: number;
    icon: typeof ArrowUpRight;
    iconClassName: string;
  }) => {
    const { sectionKey, title, count, icon: Icon, iconClassName } = params;
    const isOpen = openSections[sectionKey];
    return (
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => toggleSection(sectionKey)}
        className={cn(
          'flex w-full items-center justify-between gap-2 px-4 py-3 text-left transition-colors md:hover:bg-gray-50 md:dark:hover:bg-gray-700/40',
          isOpen && 'border-b border-gray-100 dark:border-gray-700/70',
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          <Icon className={iconClassName} />
          <h3 className="truncate text-sm font-semibold text-gray-900 dark:text-white">
            {title}
          </h3>
          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-600 tabular-nums dark:bg-gray-700 dark:text-gray-300">
            {count}
          </span>
        </div>
        <ChevronDown
          className={cn(
            'h-4 w-4 shrink-0 text-gray-400 transition-transform duration-200 dark:text-gray-500',
            isOpen && 'rotate-180',
          )}
        />
      </button>
    );
  };

  const renderGroup = (
    title: string,
    items: Category[],
    type: CategoryType,
  ) => {
    const isExpense = type === 'expense';
    const isOpen = openSections[type];
    return (
      <Card>
        {renderAccordionHeader({
          sectionKey: type,
          title,
          count: items.length,
          icon: isExpense ? ArrowUpRight : ArrowDownLeft,
          iconClassName: cn(
            'h-4 w-4 rounded-lg p-0.5 box-content shrink-0',
            isExpense
              ? 'bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400'
              : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400',
          ),
        })}

        {isOpen &&
          (items.length === 0 ? (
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
                          !cat.isSystem &&
                            'md:hover:bg-gray-50 md:dark:hover:bg-gray-700/40',
                          !cat.isActive && 'opacity-55',
                          isInteractive &&
                            'cursor-pointer focus:outline-none focus-visible:bg-blue-50/50 dark:focus-visible:bg-blue-900/20',
                        )}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-medium text-gray-900 dark:text-white">
                              {cat.name}
                            </span>
                            {!cat.isActive && (
                              <Badge variant="neutral">Inactiva</Badge>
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
                              label={
                                cat.isActive
                                  ? 'Desactivar categoría'
                                  : 'Activar categoría'
                              }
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
          ))}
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
        <div className="space-y-3">
          <div className="h-14 animate-pulse rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800" />
          <div className="h-14 animate-pulse rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800" />
          <div className="h-14 animate-pulse rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800" />
        </div>
      ) : (
        <div className="space-y-3.5">
          {renderGroup('Gastos', expenseCategories, 'expense')}
          {renderGroup('Ingresos', incomeCategories, 'income')}

          <Card>
            {renderAccordionHeader({
              sectionKey: 'tags',
              title: 'Etiquetas',
              count: localTags.length,
              icon: Hash,
              iconClassName:
                'h-4 w-4 rounded-lg p-0.5 box-content shrink-0 bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',
            })}

            {openSections.tags && (
              <>
                {tagError && (
                  <div className="px-4 pt-3">
                    <ErrorAlert message={tagError} compact />
                  </div>
                )}

                {localTags.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-gray-500 dark:text-gray-400">
                    Aún no hay etiquetas. Creá una con el botón + en la pestaña
                    Etiqueta.
                  </div>
                ) : (
                  <ul className="divide-y divide-gray-100 dark:divide-gray-700/70">
                    {localTags.map((tag) => {
                      const confirming = confirmDeleteTagId === tag.id;
                      return (
                        <li key={tag.id}>
                          <SwipeableRow
                            disabled={confirming}
                            rightActions={[
                              {
                                id: 'delete',
                                label: 'Eliminar',
                                icon: Trash2,
                                tone: 'danger',
                                onClick: () => setConfirmDeleteTagId(tag.id),
                              },
                            ]}
                          >
                            <div
                              role={!confirming ? 'button' : undefined}
                              tabIndex={!confirming ? 0 : undefined}
                              onClick={() => {
                                if (!confirming) openEditTag(tag);
                              }}
                              onKeyDown={(e) => {
                                if (confirming) return;
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  openEditTag(tag);
                                }
                              }}
                              className={cn(
                                'flex items-center justify-between gap-2 px-4 py-2.5 transition-colors md:hover:bg-gray-50 md:dark:hover:bg-gray-700/40',
                                !confirming &&
                                  'cursor-pointer focus:outline-none focus-visible:bg-blue-50/50 dark:focus-visible:bg-blue-900/20',
                              )}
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
                                  {tag.usageCount === 1
                                    ? 'movimiento'
                                    : 'movimientos'}
                                </span>
                              </div>

                              {confirming ? (
                                <div
                                  className="flex shrink-0 items-center gap-1"
                                  onClick={(e) => e.stopPropagation()}
                                >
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
                                <div className="hidden shrink-0 items-center gap-0.5 md:flex">
                                  <IconButton
                                    label={`Editar etiqueta #${tag.name}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openEditTag(tag);
                                    }}
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </IconButton>
                                  <IconButton
                                    label={`Eliminar etiqueta #${tag.name}`}
                                    variant="danger"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setConfirmDeleteTagId(tag.id);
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
              </>
            )}
          </Card>
        </div>
      )}

      <CategoryFormModal
        open={modalOpen}
        editing={editing}
        editingTag={editingTag}
        defaultTab={defaultTab}
        categories={categories}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
          setEditingTag(null);
        }}
        onSaved={onChanged}
        onTagSaved={handleTagSaved}
      />
    </div>
  );
}
