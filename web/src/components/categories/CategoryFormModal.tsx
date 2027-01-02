import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api } from '../../lib/api';
import {
  TAG_COLORS,
  TAG_COLOR_BADGE_VARIANT,
  TAG_COLOR_SWATCH,
} from '../../lib/constants';
import { cn } from '../../lib/format';
import type { Category, CategoryType, Tag, TagColor } from '../../types/models';
import { DrawerModal } from '../DrawerModal';
import { Badge } from '../ui/Badge';
import { ErrorAlert } from '../ui/ErrorAlert';
import { FormField, inputClass } from '../ui/FormFields';
import { ModalFooter } from '../ui/ModalFooter';
import { SegmentedControl } from '../ui/SegmentedControl';

export type CategoryModalTab = CategoryType | 'tag';

export interface CategoryFormModalProps {
  open: boolean;
  editing: Category | null;
  editingTag?: Tag | null;
  defaultTab?: CategoryModalTab;
  categories: Category[];
  onClose: () => void;
  onSaved: () => void;
  onTagSaved?: (tag: Tag) => void;
}

export function CategoryFormModal({
  open,
  editing,
  editingTag = null,
  defaultTab = 'expense',
  categories,
  onClose,
  onSaved,
  onTagSaved,
}: CategoryFormModalProps) {
  const [activeTab, setActiveTab] = useState<CategoryModalTab>(defaultTab);
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState('');
  const [sortOrder, setSortOrder] = useState('');
  const [tagName, setTagName] = useState('');
  const [tagColor, setTagColor] = useState<TagColor>('blue');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const isEditingCategory = editing !== null;
  const isEditingTag = editingTag !== null;
  const isEditingAny = isEditingCategory || isEditingTag;
  const showTagForm = isEditingTag || (!isEditingCategory && activeTab === 'tag');
  const categoryType: CategoryType =
    editing?.categoryType ?? (activeTab === 'income' ? 'income' : 'expense');

  useEffect(() => {
    if (!open) return;
    if (editingTag) {
      setActiveTab('tag');
      setTagName(editingTag.name);
      setTagColor(editingTag.color);
      setName('');
      setParentId('');
      setSortOrder('');
    } else if (editing) {
      setActiveTab(editing.categoryType);
      setName(editing.name);
      setParentId(editing.parentId ?? '');
      setSortOrder(String(editing.sortOrder));
      setTagName('');
      setTagColor('blue');
    } else {
      setActiveTab(defaultTab);
      setName('');
      setParentId('');
      setSortOrder('');
      setTagName('');
      setTagColor('blue');
    }
    setFormError(null);
    setSubmitting(false);
  }, [open, editing, editingTag, defaultTab]);

  const parentOptions = useMemo(
    () =>
      categories.filter(
        (c) =>
          c.isActive &&
          c.categoryType === categoryType &&
          c.id !== editing?.id &&
          c.parentId === null,
      ),
    [categories, categoryType, editing?.id],
  );

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (showTagForm) {
      const trimmedTag = tagName.trim();
      if (!trimmedTag) {
        setFormError('El nombre de la etiqueta es obligatorio.');
        return;
      }

      setSubmitting(true);
      setFormError(null);
      try {
        const saved = editingTag
          ? await api.updateTag(editingTag.id, {
              name: trimmedTag,
              color: tagColor,
            })
          : await api.createTag({
              name: trimmedTag,
              color: tagColor,
            });
        onTagSaved?.(saved);
        onClose();
        onSaved();
      } catch (err) {
        setFormError(
          err instanceof Error
            ? err.message
            : 'No se pudo guardar la etiqueta.',
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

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
      onClose();
      onSaved();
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

  const modalTitle = isEditingTag
    ? 'Editar etiqueta'
    : isEditingCategory
      ? 'Editar categoría'
      : activeTab === 'tag'
        ? 'Nueva etiqueta'
        : 'Nueva categoría';

  return (
    <DrawerModal
      open={open}
      onClose={() => {
        if (!submitting) onClose();
      }}
      title={modalTitle}
      size="sm"
    >
      <form
        onSubmit={(e) => {
          void handleSubmit(e);
        }}
        className="space-y-3.5"
      >
        {formError && <ErrorAlert message={formError} compact />}

        {!isEditingAny && (
          <SegmentedControl<CategoryModalTab>
            value={activeTab}
            onChange={(next) => {
              setActiveTab(next);
              setParentId('');
              setFormError(null);
            }}
            options={[
              {
                id: 'expense',
                label: 'Gasto',
                activeClassName: 'bg-rose-600 text-white shadow-sm',
              },
              {
                id: 'income',
                label: 'Ingreso',
                activeClassName: 'bg-emerald-600 text-white shadow-sm',
              },
              {
                id: 'tag',
                label: 'Etiqueta',
                activeClassName: 'bg-blue-600 text-white shadow-sm',
              },
            ]}
          />
        )}

        {showTagForm ? (
          <>
            <FormField htmlFor="tag-name" label="Nombre">
              <input
                id="tag-name"
                type="text"
                required
                maxLength={40}
                value={tagName}
                onChange={(e) => setTagName(e.target.value)}
                placeholder="Ej: vacaciones"
                className={inputClass}
              />
            </FormField>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-gray-700 dark:text-gray-300">
                Color
              </span>
              <div
                role="radiogroup"
                aria-label="Color de etiqueta"
                className="flex flex-wrap items-center gap-2"
              >
                {TAG_COLORS.map((color) => {
                  const selected = tagColor === color;
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setTagColor(color)}
                      aria-label={`Color ${color}`}
                      aria-pressed={selected}
                      className={cn(
                        'h-7 w-7 rounded-full transition-transform focus:outline-none',
                        TAG_COLOR_SWATCH[color],
                        selected
                          ? 'scale-110 ring-2 ring-blue-500 ring-offset-2 dark:ring-offset-gray-800'
                          : 'opacity-75 hover:opacity-100',
                      )}
                    />
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-500 dark:border-gray-700 dark:bg-gray-700/40 dark:text-gray-400">
              <span>Vista previa:</span>
              <Badge variant={TAG_COLOR_BADGE_VARIANT[tagColor]} className="text-xs">
                #{tagName.trim() || 'etiqueta'}
              </Badge>
            </div>
          </>
        ) : (
          <>
            <FormField htmlFor="cat-name" label="Nombre">
              <input
                id="cat-name"
                type="text"
                required
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej: Supermercado"
                className={inputClass}
              />
            </FormField>

            <div className="grid grid-cols-3 gap-3">
              <FormField htmlFor="cat-parent" label="Padre" className="col-span-2">
                <select
                  id="cat-parent"
                  value={parentId}
                  onChange={(e) => setParentId(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Ninguna</option>
                  {parentOptions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField htmlFor="cat-sort" label="Orden">
                <input
                  id="cat-sort"
                  type="number"
                  step="1"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  placeholder="0"
                  className={cn(inputClass, 'tabular-nums')}
                />
              </FormField>
            </div>
          </>
        )}

        <ModalFooter
          onCancel={onClose}
          submitLabel={isEditingAny ? 'Guardar' : 'Crear'}
          submittingLabel="Guardando..."
          submitting={submitting}
        />
      </form>
    </DrawerModal>
  );
}
