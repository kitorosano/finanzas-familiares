import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api } from '../../lib/api';
import { cn } from '../../lib/format';
import type { Category, CategoryType } from '../../types/models';
import { DrawerModal } from '../DrawerModal';
import { ErrorAlert } from '../ui/ErrorAlert';
import { FormField, ToggleRow, inputClass } from '../ui/FormFields';
import { ModalFooter } from '../ui/ModalFooter';
import { SegmentedControl } from '../ui/SegmentedControl';

export interface CategoryFormModalProps {
  open: boolean;
  editing: Category | null;
  defaultType: CategoryType;
  categories: Category[];
  onClose: () => void;
  onSaved: () => void;
}

export function CategoryFormModal({
  open,
  editing,
  defaultType,
  categories,
  onClose,
  onSaved,
}: CategoryFormModalProps) {
  const [name, setName] = useState('');
  const [categoryType, setCategoryType] = useState<CategoryType>(defaultType);
  const [parentId, setParentId] = useState('');
  const [sortOrder, setSortOrder] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setName(editing.name);
      setCategoryType(editing.categoryType);
      setParentId(editing.parentId ?? '');
      setSortOrder(String(editing.sortOrder));
      setIsActive(editing.isActive);
    } else {
      setName('');
      setCategoryType(defaultType);
      setParentId('');
      setSortOrder('');
      setIsActive(true);
    }
    setFormError(null);
    setSubmitting(false);
  }, [open, editing, defaultType]);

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
          isActive,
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

  return (
    <DrawerModal
      open={open}
      onClose={() => {
        if (!submitting) onClose();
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
        {formError && <ErrorAlert message={formError} compact />}

        {!editing && (
          <SegmentedControl<CategoryType>
            value={categoryType}
            onChange={(next) => {
              setCategoryType(next);
              setParentId('');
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
            ]}
          />
        )}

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

        {editing && (
          <ToggleRow
            label="Categoría activa"
            checked={isActive}
            onChange={setIsActive}
          />
        )}

        <ModalFooter
          onCancel={onClose}
          submitLabel={editing ? 'Guardar' : 'Crear'}
          submittingLabel="Guardando..."
          submitting={submitting}
        />
      </form>
    </DrawerModal>
  );
}
