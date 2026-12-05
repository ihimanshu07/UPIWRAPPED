'use client';

import { motion, useReducedMotion } from 'framer-motion';

interface Props {
  /** 0..1 of the track width. */
  fraction: number;
  /** Rank in the list, used to stagger the growth. */
  rank?: number;
  highlighted?: boolean;
}

/**
 * A horizontal bar that grows from 0. scaleX only — no layout, no width
 * animation, so it stays on the compositor.
 */
export function Bar({ fraction, rank = 0, highlighted = true }: Props) {
  const reduced = useReducedMotion();
  const target = Math.max(0.02, Math.min(1, fraction));

  return (
    <div className="h-[8px] w-full overflow-hidden rounded-pill bg-track">
      <motion.div
        className={`h-full w-full origin-left rounded-pill ${
          highlighted ? 'bg-accent' : 'bg-paper/25'
        }`}
        initial={{ scaleX: reduced ? target : 0 }}
        animate={{ scaleX: target }}
        transition={
          reduced
            ? { duration: 0 }
            : { type: 'spring', stiffness: 90, damping: 18, delay: 0.3 + rank * 0.1 }
        }
      />
    </div>
  );
}

/**
 * The 12-month column chart. Same rules: scaleY from 0, staggered by month,
 * peak month in the accent colour and everything else muted.
 */
export function ColumnChart({
  values,
  highlightIndex,
  dimIndex,
  labels,
}: {
  values: number[];
  highlightIndex?: number | null;
  dimIndex?: number | null;
  labels: string[];
}) {
  const reduced = useReducedMotion();
  const max = Math.max(...values, 1);

  return (
    <div className="flex h-[190px] w-full items-end gap-[5px]">
      {values.map((v, i) => {
        const fraction = Math.max(0.025, v / max);
        const isPeak = highlightIndex === i;
        const isLow = dimIndex === i;
        return (
          <div key={i} className="flex h-full flex-1 flex-col justify-end gap-2.5">
            <div className="relative h-full w-full">
              <motion.div
                className={`absolute bottom-0 h-full w-full origin-bottom rounded-[5px] ${
                  isPeak ? 'bg-accent' : isLow ? 'bg-paper/45' : 'bg-paper/15'
                }`}
                initial={{ scaleY: reduced ? fraction : 0 }}
                animate={{ scaleY: fraction }}
                transition={
                  reduced
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 110, damping: 16, delay: 0.3 + i * 0.035 }
                }
              />
            </div>
            <span
              className={`text-center text-[9px] font-medium uppercase tracking-[0.06em] ${
                isPeak ? 'text-accent' : 'text-muted/80'
              }`}
            >
              {labels[i]?.[0]}
            </span>
          </div>
        );
      })}
    </div>
  );
}
