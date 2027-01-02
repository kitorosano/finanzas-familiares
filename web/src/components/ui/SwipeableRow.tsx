import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentType,
  type MouseEvent,
  type ReactNode,
  type TouchEvent,
} from 'react';
import { cn } from '../../lib/format';

export type SwipeActionTone =
  | 'danger'
  | 'primary'
  | 'success'
  | 'neutral'
  | 'warning';

export interface SwipeAction {
  id: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  onClick: () => void;
  tone?: SwipeActionTone;
  disabled?: boolean;
}

export interface SwipeableRowProps {
  children: ReactNode;
  leftActions?: SwipeAction[];
  rightActions?: SwipeAction[];
  disabled?: boolean;
  className?: string;
}

const ACTION_WIDTH = 72;
const OPEN_EVENT = 'swipeable-row-open';
const AXIS_LOCK_PX = 10;
const AXIS_RATIO = 1.2;
const SNAP_OPEN_RATIO = 0.4;
const FLICK_VELOCITY_PX_MS = 0.35;

const TONE_CLASSES: Record<SwipeActionTone, string> = {
  danger: 'bg-rose-600 text-white active:bg-rose-700',
  primary: 'bg-blue-600 text-white active:bg-blue-700',
  success: 'bg-emerald-600 text-white active:bg-emerald-700',
  warning: 'bg-amber-500 text-white active:bg-amber-600',
  neutral: 'bg-gray-600 text-white active:bg-gray-700',
};

function isDesktopViewport(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(min-width: 768px)').matches;
}

export function SwipeableRow({
  children,
  leftActions = [],
  rightActions = [],
  disabled = false,
  className,
}: SwipeableRowProps) {
  const rowId = useId();
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [activeSide, setActiveSide] = useState<'left' | 'right' | null>(null);

  const offsetRef = useRef(0);
  const hideTimerRef = useRef<number | null>(null);
  const gestureRef = useRef<{
    startX: number;
    startY: number;
    startTime: number;
    startOffset: number;
    axis: 'undecided' | 'horizontal' | 'vertical';
    lastX: number;
    lastTime: number;
  } | null>(null);
  const justSwipedRef = useRef(false);

  const leftWidth = leftActions.length * ACTION_WIDTH;
  const rightWidth = rightActions.length * ACTION_WIDTH;
  const hasActions = leftWidth > 0 || rightWidth > 0;
  const swipeEnabled = !disabled && hasActions;

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearHideTimer, [clearHideTimer]);

  const setOffsetValue = useCallback(
    (next: number, immediateHide = false) => {
      offsetRef.current = next;
      setOffset(next);
      if (next > 0) {
        clearHideTimer();
        setActiveSide('left');
      } else if (next < 0) {
        clearHideTimer();
        setActiveSide('right');
      } else if (immediateHide) {
        clearHideTimer();
        setActiveSide(null);
      } else {
        clearHideTimer();
        hideTimerRef.current = window.setTimeout(() => {
          hideTimerRef.current = null;
          if (offsetRef.current === 0) {
            setActiveSide(null);
          }
        }, 240);
      }
    },
    [clearHideTimer],
  );

  const close = useCallback(() => {
    if (offsetRef.current !== 0) {
      setOffsetValue(0);
    }
  }, [setOffsetValue]);

  useEffect(() => {
    if (!swipeEnabled && offsetRef.current !== 0) {
      setOffsetValue(0, true);
    }
  }, [swipeEnabled, setOffsetValue]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleSiblingOpen = (event: Event) => {
      const custom = event as CustomEvent<{ id?: string }>;
      if (custom.detail?.id !== rowId) {
        close();
      }
    };

    const handleScroll = () => {
      if (offsetRef.current !== 0) {
        close();
      }
    };

    const mq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(min-width: 768px)')
        : null;
    const handleMediaChange = () => {
      if (mq?.matches) {
        close();
      }
    };

    window.addEventListener(OPEN_EVENT, handleSiblingOpen);
    window.addEventListener('scroll', handleScroll, {
      passive: true,
      capture: true,
    });
    mq?.addEventListener('change', handleMediaChange);

    return () => {
      window.removeEventListener(OPEN_EVENT, handleSiblingOpen);
      window.removeEventListener('scroll', handleScroll, { capture: true });
      mq?.removeEventListener('change', handleMediaChange);
    };
  }, [rowId, close]);

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    if (!swipeEnabled || isDesktopViewport()) return;
    if (event.touches.length !== 1) return;
    const touch = event.touches[0];
    const now = Date.now();
    gestureRef.current = {
      startX: touch.clientX,
      startY: touch.clientY,
      startTime: now,
      startOffset: offsetRef.current,
      axis: 'undecided',
      lastX: touch.clientX,
      lastTime: now,
    };
  };

  const handleTouchMove = (event: TouchEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (!g || !swipeEnabled || isDesktopViewport()) return;
    if (event.touches.length !== 1) return;

    const touch = event.touches[0];
    const dx = touch.clientX - g.startX;
    const dy = touch.clientY - g.startY;

    if (g.axis === 'undecided') {
      if (Math.abs(dx) > AXIS_LOCK_PX && Math.abs(dx) > Math.abs(dy) * AXIS_RATIO) {
        g.axis = 'horizontal';
        setDragging(true);
        window.dispatchEvent(
          new CustomEvent(OPEN_EVENT, { detail: { id: rowId } }),
        );
      } else if (Math.abs(dy) > AXIS_LOCK_PX && Math.abs(dy) >= Math.abs(dx)) {
        g.axis = 'vertical';
        return;
      } else {
        return;
      }
    }

    if (g.axis !== 'horizontal') return;

    g.lastX = touch.clientX;
    g.lastTime = Date.now();

    let raw = g.startOffset + dx;
    if (raw > 0) {
      if (leftWidth === 0) {
        raw = 0;
      } else if (raw > leftWidth) {
        raw = leftWidth + (raw - leftWidth) * 0.2;
      }
    } else if (raw < 0) {
      if (rightWidth === 0) {
        raw = 0;
      } else if (raw < -rightWidth) {
        raw = -rightWidth + (raw + rightWidth) * 0.2;
      }
    }

    setOffsetValue(raw);
  };

  const finishGesture = () => {
    const g = gestureRef.current;
    gestureRef.current = null;
    if (!g) return;

    if (g.axis !== 'horizontal') {
      setDragging(false);
      return;
    }

    setDragging(false);
    justSwipedRef.current = true;
    window.setTimeout(() => {
      justSwipedRef.current = false;
    }, 250);

    const elapsed = Math.max(1, Date.now() - g.startTime);
    const totalDx = g.lastX - g.startX;
    const velocity = totalDx / elapsed;
    const current = offsetRef.current;

    if (current > 0 && leftWidth > 0) {
      const shouldOpen =
        current >= leftWidth * SNAP_OPEN_RATIO ||
        (g.startOffset === 0 && velocity > FLICK_VELOCITY_PX_MS);
      setOffsetValue(shouldOpen ? leftWidth : 0);
      if (shouldOpen) {
        window.dispatchEvent(
          new CustomEvent(OPEN_EVENT, { detail: { id: rowId } }),
        );
      }
      return;
    }

    if (current < 0 && rightWidth > 0) {
      const shouldOpen =
        Math.abs(current) >= rightWidth * SNAP_OPEN_RATIO ||
        (g.startOffset === 0 && velocity < -FLICK_VELOCITY_PX_MS);
      setOffsetValue(shouldOpen ? -rightWidth : 0);
      if (shouldOpen) {
        window.dispatchEvent(
          new CustomEvent(OPEN_EVENT, { detail: { id: rowId } }),
        );
      }
      return;
    }

    setOffsetValue(0);
  };

  const handleClickCapture = (event: MouseEvent<HTMLDivElement>) => {
    if (justSwipedRef.current) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (offsetRef.current !== 0) {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  };

  const renderTray = (actions: SwipeAction[], side: 'left' | 'right') => {
    if (actions.length === 0 || activeSide !== side) return null;
    const fullWidth = actions.length * ACTION_WIDTH;
    const revealedWidth =
      side === 'left' ? Math.max(0, offset) : Math.max(0, -offset);
    const isVisible = revealedWidth > 0;

    return (
      <div
        aria-hidden={!isVisible}
        className={cn(
          'absolute inset-y-0 overflow-hidden md:hidden',
          side === 'left' ? 'left-0' : 'right-0',
          !dragging && 'transition-[width] duration-200 ease-out',
          !isVisible && 'pointer-events-none',
        )}
        style={{ width: revealedWidth }}
      >
        <div
          className={cn(
            'absolute inset-y-0 flex',
            side === 'left' ? 'left-0' : 'right-0',
          )}
          style={{ width: fullWidth }}
        >
          {actions.map((action) => {
            const Icon = action.icon;
            const tone = action.tone ?? 'neutral';
            return (
              <button
                key={action.id}
                type="button"
                disabled={action.disabled}
                tabIndex={isVisible ? 0 : -1}
                onClick={(e) => {
                  e.stopPropagation();
                  close();
                  action.onClick();
                }}
                aria-label={action.label}
                className={cn(
                  'flex h-full shrink-0 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors disabled:opacity-50',
                  TONE_CLASSES[tone],
                )}
                style={{ width: ACTION_WIDTH }}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="max-w-full truncate">{action.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="relative overflow-hidden" style={{ isolation: 'isolate' }}>
      {!disabled && renderTray(leftActions, 'left')}
      {!disabled && renderTray(rightActions, 'right')}

      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={finishGesture}
        onTouchCancel={finishGesture}
        onClickCapture={handleClickCapture}
        onTransitionEnd={(event) => {
          if (event.target === event.currentTarget && offsetRef.current === 0) {
            clearHideTimer();
            setActiveSide(null);
          }
        }}
        style={{
          ...(offset !== 0
            ? { transform: `translate3d(${offset}px, 0, 0)` }
            : undefined),
          WebkitBackfaceVisibility: 'hidden',
          backfaceVisibility: 'hidden',
        }}
        className={cn(
          'relative z-10 bg-white touch-pan-y dark:bg-gray-800',
          !dragging && 'transition-transform duration-200 ease-out',
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}
