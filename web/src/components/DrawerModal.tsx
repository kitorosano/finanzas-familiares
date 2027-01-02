import { useEffect, useRef, type ReactNode, type TouchEvent } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { cn } from '../lib/format';

export interface DrawerModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  expandable?: boolean;
  expanded?: boolean;
  onToggleExpand?: () => void;
}

const SIZE_CLASSES: Record<NonNullable<DrawerModalProps['size']>, string> = {
  sm: 'sm:max-w-sm',
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-2xl',
};

let openDrawerCount = 0;
let savedBodyOverflow = '';
let savedHtmlOverflow = '';

function lockPageScroll() {
  if (openDrawerCount === 0) {
    savedBodyOverflow =
      document.body.style.overflow === 'hidden'
        ? ''
        : document.body.style.overflow;
    savedHtmlOverflow =
      document.documentElement.style.overflow === 'hidden'
        ? ''
        : document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
  }
  openDrawerCount += 1;
}

function unlockPageScroll() {
  openDrawerCount = Math.max(0, openDrawerCount - 1);
  if (openDrawerCount === 0) {
    document.body.style.overflow = savedBodyOverflow;
    document.documentElement.style.overflow = savedHtmlOverflow;
    savedBodyOverflow = '';
    savedHtmlOverflow = '';
  }
}

export function DrawerModal({
  open,
  onClose,
  title,
  children,
  size = 'md',
  expandable = false,
  expanded = false,
  onToggleExpand,
}: DrawerModalProps) {
  const touchStartYRef = useRef<number | null>(null);
  const swipedRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current();
    };

    lockPageScroll();
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      unlockPageScroll();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (!open) return null;

  const handleTouchStart = (event: TouchEvent<HTMLElement>) => {
    if (!expandable) return;
    touchStartYRef.current = event.touches[0]?.clientY ?? null;
    swipedRef.current = false;
  };

  const handleTouchEnd = (event: TouchEvent<HTMLElement>) => {
    if (!expandable || !onToggleExpand || touchStartYRef.current === null) {
      return;
    }
    const endY = event.changedTouches[0]?.clientY;
    if (endY === undefined) {
      touchStartYRef.current = null;
      return;
    }
    const deltaY = touchStartYRef.current - endY;
    touchStartYRef.current = null;
    if (deltaY > 30) {
      swipedRef.current = true;
      if (!expanded) onToggleExpand();
    } else if (deltaY < -30) {
      swipedRef.current = true;
      if (expanded) onToggleExpand();
    }
  };

  const handlePillClick = () => {
    if (!expandable || !onToggleExpand) return;
    if (swipedRef.current) {
      swipedRef.current = false;
      return;
    }
    onToggleExpand();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="fixed inset-0 bg-gray-900/50 backdrop-blur-[1px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        className={cn(
          'relative z-10 flex w-full flex-col overflow-hidden',
          expandable
            ? cn(
                'transition-[height,max-height] duration-200 ease-out',
                expanded
                  ? 'h-[92dvh] max-h-[95dvh] sm:h-[85dvh]'
                  : 'max-h-[75dvh] sm:max-h-[82dvh]',
              )
            : 'max-h-[90dvh]',
          'rounded-t-2xl sm:rounded-2xl',
          'border border-gray-200 bg-white shadow-xl',
          'dark:border-gray-700 dark:bg-gray-800',
          SIZE_CLASSES[size],
        )}
      >
        {expandable ? (
          <button
            type="button"
            onClick={handlePillClick}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            aria-label={expanded ? 'Contraer panel' : 'Expandir panel'}
            className="flex w-full touch-none justify-center pt-2.5 pb-1 focus:outline-none sm:hidden"
          >
            <div className="h-1 w-10 rounded-full bg-gray-300 dark:bg-gray-600" />
          </button>
        ) : (
          <div className="flex justify-center pt-2.5 sm:hidden">
            <div className="h-1 w-10 rounded-full bg-gray-300 dark:bg-gray-600" />
          </div>
        )}

        <div className="flex items-center justify-between gap-2 border-b border-gray-200 px-4 py-3 dark:border-gray-700 sm:px-5">
          <h2 className="truncate text-base font-semibold text-gray-900 dark:text-white">
            {title}
          </h2>
          <div className="flex shrink-0 items-center gap-1">
            {expandable && onToggleExpand && (
              <button
                type="button"
                onClick={onToggleExpand}
                aria-label={expanded ? 'Contraer panel' : 'Expandir panel'}
                title={expanded ? 'Contraer panel' : 'Expandir panel'}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-white"
              >
                {expanded ? (
                  <ChevronDown className="h-5 w-5" />
                ) : (
                  <ChevronUp className="h-5 w-5" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              title="Cerrar"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div
          className="flex-1 overflow-y-auto overscroll-y-contain px-4 pt-4 pb-safe-modal sm:px-5 sm:py-5"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
