'use client';

import { animate, motion, useMotionValue, type AnimationPlaybackControls } from 'framer-motion';
import { useEffect, useRef } from 'react';

interface Props {
  count: number;
  index: number;
  /** Milliseconds a card holds before advancing. */
  durationMs: number;
  paused: boolean;
  onComplete: () => void;
}

/**
 * Instagram-style segmented progress.
 *
 * The active segment is driven by a MotionValue, not React state, so a filling
 * bar costs zero re-renders and animates transform only. The same
 * playback controls give us real pause/resume on hold.
 */
export function ProgressBars({ count, index, durationMs, paused, onComplete }: Props) {
  const progress = useMotionValue(0);
  const playback = useRef<AnimationPlaybackControls | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    progress.jump(0);
    const controls = animate(progress, 1, {
      duration: durationMs / 1000,
      ease: 'linear',
      onComplete: () => onCompleteRef.current(),
    });
    playback.current = controls;
    return () => {
      controls.stop();
      playback.current = null;
    };
  }, [index, durationMs, progress]);

  useEffect(() => {
    const controls = playback.current;
    if (!controls) return;
    if (paused) controls.pause();
    else controls.play();
  }, [paused, index]);

  return (
    <div
      className="flex w-full items-center gap-[5px] px-gutter pt-5"
      role="progressbar"
      aria-valuemin={1}
      aria-valuemax={count}
      aria-valuenow={index + 1}
      aria-label={`Card ${index + 1} of ${count}`}
    >
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="h-[2.5px] flex-1 overflow-hidden rounded-pill bg-track">
          {i < index ? (
            <div className="h-full w-full rounded-pill bg-paper/70" />
          ) : i === index ? (
            <motion.div
              className="h-full w-full origin-left rounded-pill bg-accent"
              style={{ scaleX: progress }}
            />
          ) : null}
        </div>
      ))}
    </div>
  );
}
