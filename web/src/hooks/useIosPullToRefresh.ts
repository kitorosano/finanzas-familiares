import { useEffect, useRef, useState } from 'react';

const PULL_THRESHOLD = 64;
const MAX_PULL = 96;
const RESISTANCE = 0.45;
const TRIGGER_HOLD_MS = 550;

function isIosStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent;
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === 'MacIntel' &&
      window.navigator.maxTouchPoints > 1);
  if (!isIos) return false;

  const mediaStandalone = window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone =
    (window.navigator as { standalone?: boolean }).standalone === true;
  return mediaStandalone || iosStandalone;
}

export interface UseIosPullToRefreshOptions {
  onRefresh: () => void;
  refreshing: boolean;
}

export interface IosPullToRefreshState {
  pullDistance: number;
  threshold: number;
  ready: boolean;
  active: boolean;
  spinning: boolean;
}

export function useIosPullToRefresh({
  onRefresh,
  refreshing,
}: UseIosPullToRefreshOptions): IosPullToRefreshState {
  const [pullDistance, setPullDistance] = useState(0);
  const [isTriggered, setIsTriggered] = useState(false);

  const startXRef = useRef<number | null>(null);
  const startYRef = useRef<number | null>(null);
  const pullingRef = useRef(false);
  const pullDistanceRef = useRef(0);
  const holdTimerRef = useRef<number | null>(null);
  const onRefreshRef = useRef(onRefresh);
  const refreshingRef = useRef(refreshing);

  onRefreshRef.current = onRefresh;
  refreshingRef.current = refreshing;

  useEffect(() => {
    if (!isIosStandalone()) return;

    const reset = () => {
      startXRef.current = null;
      startYRef.current = null;
      pullingRef.current = false;
      pullDistanceRef.current = 0;
      setPullDistance(0);
    };

    const handleTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) return;
      if (refreshingRef.current) return;
      if (document.body.style.overflow === 'hidden') return;
      if (window.scrollY > 2) return;

      const target = event.target as HTMLElement | null;
      if (target?.closest('[role="dialog"]')) return;

      const touch = event.touches[0];
      startXRef.current = touch.clientX;
      startYRef.current = touch.clientY;
      pullingRef.current = true;
    };

    const handleTouchMove = (event: TouchEvent) => {
      if (
        !pullingRef.current ||
        startXRef.current === null ||
        startYRef.current === null
      ) {
        return;
      }
      if (event.touches.length !== 1 || window.scrollY > 2) {
        reset();
        return;
      }

      const touch = event.touches[0];
      const dx = touch.clientX - startXRef.current;
      const dy = touch.clientY - startYRef.current;

      if (dy <= 0 || Math.abs(dx) > dy) {
        reset();
        return;
      }

      const nextDistance = Math.min(dy * RESISTANCE, MAX_PULL);
      pullDistanceRef.current = nextDistance;
      setPullDistance(nextDistance);
    };

    const handleTouchEnd = () => {
      if (!pullingRef.current) return;

      const finalDistance = pullDistanceRef.current;
      reset();

      if (finalDistance >= PULL_THRESHOLD) {
        setIsTriggered(true);
        onRefreshRef.current();
        if (holdTimerRef.current !== null) {
          window.clearTimeout(holdTimerRef.current);
        }
        holdTimerRef.current = window.setTimeout(() => {
          setIsTriggered(false);
          holdTimerRef.current = null;
        }, TRIGGER_HOLD_MS);
      }
    };

    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', reset, { passive: true });

    return () => {
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', reset);
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
      }
    };
  }, []);

  return {
    pullDistance,
    threshold: PULL_THRESHOLD,
    ready: pullDistance >= PULL_THRESHOLD,
    active: pullDistance > 8 || isTriggered,
    spinning: isTriggered || (refreshing && pullDistance > 0),
  };
}
