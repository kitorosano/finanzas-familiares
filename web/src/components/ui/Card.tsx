import type { ComponentType, ReactNode } from 'react';
import { cn } from '../../lib/format';

export interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className }: CardProps) {
  return (
    <section
      className={cn(
        'overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800',
        className,
      )}
    >
      {children}
    </section>
  );
}

export interface CardHeaderProps {
  icon: ComponentType<{ className?: string }>;
  iconClassName?: string;
  title: string;
  count?: number;
  countClassName?: string;
  action?: ReactNode;
  compact?: boolean;
}

export function CardHeader({
  icon: Icon,
  iconClassName = 'h-4 w-4 text-blue-600 dark:text-blue-400',
  title,
  count,
  countClassName = 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300',
  action,
  compact = false,
}: CardHeaderProps) {
  return (
    <div
      className={cn(
        'flex items-center justify-between border-b border-gray-100 px-4 dark:border-gray-700/70',
        compact ? 'py-2.5' : 'py-3',
      )}
    >
      <div className="flex items-center gap-2">
        <Icon className={iconClassName} />
        <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
          {title}
        </h2>
        {count !== undefined && (
          <span
            className={cn(
              'rounded-full px-1.5 py-0.5 text-[11px] font-medium',
              countClassName,
            )}
          >
            {count}
          </span>
        )}
      </div>
      {action}
    </div>
  );
}
