import type { ComponentType, ReactNode } from 'react';
import { cn } from '../../lib/format';

export interface EmptyStateProps {
  icon: ComponentType<{ className?: string }>;
  message: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon: Icon,
  message,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div className={cn('px-4 py-12 text-center', className)}>
      <Icon className="mx-auto mb-2 h-8 w-8 text-gray-300 dark:text-gray-600" />
      <p className="text-sm font-medium text-gray-600 dark:text-gray-300">
        {message}
      </p>
      {action && <div className="mt-3 flex justify-center">{action}</div>}
    </div>
  );
}
