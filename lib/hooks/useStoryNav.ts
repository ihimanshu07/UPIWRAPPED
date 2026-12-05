'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

interface Options {
  count: number;
  /** Zero-based card to open on. */
  initialIndex?: number;
  /** Called when the last card finishes. */
  onFinish?: () => void;
}

const HOLD_MS = 200;
const SWIPE_PX = 48;

/**
 * Story navigation: tap zones, hold-to-pause, horizontal swipe, arrow keys
 * and space. Returns handlers to spread onto the card surface.
 */
export function useStoryNav({ count, initialIndex = 0, onFinish }: Options) {
  const [index, setIndex] = useState(() =>
    Math.max(0, Math.min(count - 1, initialIndex)),
  );
  const [holding, setHolding] = useState(false);
  const [manuallyPaused, setManuallyPaused] = useState(false);
  const [finished, setFinished] = useState(false);

  const pointerStart = useRef<{ x: number; y: number; t: number } | null>(null);
  const holdTimer = useRef<number | null>(null);

  const clearHoldTimer = () => {
    if (holdTimer.current !== null) {
      window.clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
  };

  const goTo = useCallback(
    (next: number) => {
      setIndex(Math.max(0, Math.min(count - 1, next)));
    },
    [count],
  );

  const next = useCallback(() => {
    setIndex((i) => {
      if (i >= count - 1) {
        setFinished(true);
        onFinish?.();
        return i;
      }
      return i + 1;
    });
  }, [count, onFinish]);

  const prev = useCallback(() => {
    setFinished(false);
    setIndex((i) => Math.max(0, i - 1));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Don't hijack keys while a control has focus.
      const target = e.target as HTMLElement | null;
      if (target && /^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName)) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        next();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prev();
      } else if (e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        setManuallyPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev]);

  useEffect(() => clearHoldTimer, []);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    pointerStart.current = { x: e.clientX, y: e.clientY, t: Date.now() };
    clearHoldTimer();
    holdTimer.current = window.setTimeout(() => setHolding(true), HOLD_MS);
  }, []);

  const onPointerUp = useCallback(
    (e: React.PointerEvent) => {
      clearHoldTimer();
      const start = pointerStart.current;
      pointerStart.current = null;
      const wasHolding = holding;
      setHolding(false);
      if (!start) return;

      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;

      // Horizontal swipe beats everything else.
      if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) next();
        else prev();
        return;
      }

      // A deliberate hold pauses; it must not also navigate.
      if (wasHolding || Date.now() - start.t > HOLD_MS * 2) return;

      // Tap zones: left third goes back, the rest goes forward.
      const bounds = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const ratio = (e.clientX - bounds.left) / bounds.width;
      if (ratio < 0.33) prev();
      else next();
    },
    [holding, next, prev],
  );

  const onPointerCancel = useCallback(() => {
    clearHoldTimer();
    pointerStart.current = null;
    setHolding(false);
  }, []);

  return {
    index,
    goTo,
    next,
    prev,
    finished,
    paused: holding || manuallyPaused,
    manuallyPaused,
    setManuallyPaused,
    handlers: {
      onPointerDown,
      onPointerUp,
      onPointerCancel,
      onPointerLeave: onPointerCancel,
    },
  };
}
