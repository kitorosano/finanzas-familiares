import type { ComponentType } from 'react';
import { cn } from '../../lib/format';

export interface SegmentedOption<T extends string> {
  id: T;
  label: string;
  icon?: ComponentType<{ className?: string }>;
  activeClassName?: string;
}

export interface SegmentedControlProps<T extends string> {
  options: Array<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  className?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  disabled = false,
  className,
}: SegmentedControlProps<T>) {
  const colsClass =
    options.length === 3
      ? 'grid-cols-3'
      : options.length === 4
        ? 'grid-cols-4'
        : 'grid-cols-2';

  return (
    <div
      className={cn(
        'grid gap-1 rounded-xl border border-gray-200 bg-gray-100 p-1 dark:border-gray-700 dark:bg-gray-700/60',
        colsClass,
        className,
      )}
    >
      {options.map((opt) => {
        const Icon = opt.icon;
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            disabled={disabled}
            onClick={() => onChange(opt.id)}
            className={cn(
              'inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-colors disabled:opacity-60 sm:text-sm',
              active
                ? opt.activeClassName ?? 'bg-blue-600 text-white shadow-sm'
                : 'text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white',
            )}
          >
            {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
            <span className="truncate">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
