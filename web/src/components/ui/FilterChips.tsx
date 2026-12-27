import { cn } from '../../lib/format';

export interface FilterChipOption<T extends string> {
  id: T;
  label: string;
  activeClassName?: string;
}

export interface FilterChipsProps<T extends string> {
  options: Array<FilterChipOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  scrollable?: boolean;
  className?: string;
}

export function FilterChips<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  scrollable = false,
  className,
}: FilterChipsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        scrollable
          ? 'flex min-w-0 items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar'
          : 'flex flex-wrap items-center gap-1.5',
        className,
      )}
    >
      {options.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            className={cn(
              'shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
              active
                ? opt.activeClassName ??
                    'border-blue-600 bg-blue-600 text-white shadow-sm'
                : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700',
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
