import type { ReactNode } from 'react';
import { cn } from '../../lib/format';

export const inputClass =
  'block w-full rounded-xl border border-gray-300 bg-gray-50 px-3 py-2 text-base sm:text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400';

export const inputWhiteClass =
  'block w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-base sm:text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400';

export const labelClass =
  'mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300';

export interface FormFieldProps {
  htmlFor: string;
  label: string;
  children: ReactNode;
  className?: string;
}

export function FormField({
  htmlFor,
  label,
  children,
  className,
}: FormFieldProps) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className={labelClass}>
        {label}
      </label>
      {children}
    </div>
  );
}

export interface ToggleRowProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  className?: string;
}

export function ToggleRow({
  label,
  checked,
  onChange,
  className,
}: ToggleRowProps) {
  return (
    <label
      className={cn(
        'flex cursor-pointer items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 dark:border-gray-700 dark:bg-gray-700/50',
        className,
      )}
    >
      <span className="text-sm font-medium text-gray-700 dark:text-gray-200">
        {label}
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700"
      />
    </label>
  );
}
