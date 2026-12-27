import type { FormEvent } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import type { Account, Category, Tag } from '../../types/models';
import { DrawerModal } from '../DrawerModal';
import { FormField, inputClass, ToggleRow } from '../ui/FormFields';

export interface AdvancedFilters {
  accountId: string;
  categoryId: string;
  tagId: string;
  occurredFrom: string;
  occurredTo: string;
  includeVoid: boolean;
}

export const EMPTY_FILTERS: AdvancedFilters = {
  accountId: '',
  categoryId: '',
  tagId: '',
  occurredFrom: '',
  occurredTo: '',
  includeVoid: false,
};

export interface TransactionFiltersDrawerProps {
  open: boolean;
  draft: AdvancedFilters;
  accounts: Account[];
  categories: Category[];
  tags: Tag[];
  onChange: (next: AdvancedFilters) => void;
  onApply: (event: FormEvent<HTMLFormElement>) => void;
  onReset: () => void;
  onClose: () => void;
}

export function TransactionFiltersDrawer({
  open,
  draft,
  accounts,
  categories,
  tags,
  onChange,
  onApply,
  onReset,
  onClose,
}: TransactionFiltersDrawerProps) {
  return (
    <DrawerModal open={open} onClose={onClose} title="Filtros" size="sm">
      <form onSubmit={onApply} className="space-y-4">
        <FormField htmlFor="tx-filter-account" label="Cuenta">
          <select
            id="tx-filter-account"
            value={draft.accountId}
            onChange={(e) => onChange({ ...draft, accountId: e.target.value })}
            className={inputClass}
          >
            <option value="">Todas las cuentas</option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name} · {acc.currencyCode}
                {!acc.isActive ? ' (inactiva)' : ''}
              </option>
            ))}
          </select>
        </FormField>

        <FormField htmlFor="tx-filter-category" label="Categoría">
          <select
            id="tx-filter-category"
            value={draft.categoryId}
            onChange={(e) => onChange({ ...draft, categoryId: e.target.value })}
            className={inputClass}
          >
            <option value="">Todas las categorías</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name} (
                {cat.categoryType === 'expense' ? 'Gasto' : 'Ingreso'})
              </option>
            ))}
          </select>
        </FormField>

        <FormField htmlFor="tx-filter-tag" label="Etiqueta">
          <select
            id="tx-filter-tag"
            value={draft.tagId}
            onChange={(e) => onChange({ ...draft, tagId: e.target.value })}
            className={inputClass}
          >
            <option value="">Todas las etiquetas</option>
            {tags.map((tag) => (
              <option key={tag.id} value={tag.id}>
                #{tag.name}
              </option>
            ))}
          </select>
        </FormField>

        <div className="grid grid-cols-2 gap-3">
          <FormField htmlFor="tx-filter-from" label="Desde">
            <input
              id="tx-filter-from"
              type="date"
              value={draft.occurredFrom}
              onChange={(e) =>
                onChange({ ...draft, occurredFrom: e.target.value })
              }
              className={inputClass}
            />
          </FormField>

          <FormField htmlFor="tx-filter-to" label="Hasta">
            <input
              id="tx-filter-to"
              type="date"
              value={draft.occurredTo}
              onChange={(e) =>
                onChange({ ...draft, occurredTo: e.target.value })
              }
              className={inputClass}
            />
          </FormField>
        </div>

        <ToggleRow
          label="Incluir anulados"
          checked={draft.includeVoid}
          onChange={(checked) => onChange({ ...draft, includeVoid: checked })}
        />

        <div className="grid grid-cols-2 gap-2.5 pt-2">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Limpiar</span>
          </button>
          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700"
          >
            <Check className="h-4 w-4" />
            <span>Aplicar</span>
          </button>
        </div>
      </form>
    </DrawerModal>
  );
}
