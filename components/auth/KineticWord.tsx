'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { motion as tokens } from '@/lib/design-tokens';

/**
 * One word in the headline, swapped on a timer. Borrowed straight from the
 * reference, where the second line of the hero is the thing that moves.
 *
 * Under reduced motion it settles on the first word and stays there.
 */
export function KineticWord({ words, intervalMs = 2200 }: { words: string[]; intervalMs?: number }) {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (reduced || words.length < 2) return;
    const id = window.setInterval(
      () => setIndex((i) => (i + 1) % words.length),
      intervalMs,
    );
    return () => window.clearInterval(id);
  }, [reduced, words.length, intervalMs]);

  const word = words[index];

  // Reserve the width of the longest word so the line never reflows.
  return (
    <span className="relative inline-grid">
      <span className="invisible col-start-1 row-start-1 t-em" aria-hidden>
        {words.reduce((a, b) => (b.length > a.length ? b : a), '')}
      </span>
      <span className="col-start-1 row-start-1 overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={word}
            className="t-em inline-block text-accent"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: '0.42em' }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: '-0.42em' }}
            transition={{ duration: reduced ? 0.2 : 0.42, ease: tokens.ease }}
          >
            {word}
          </motion.span>
        </AnimatePresence>
      </span>
    </span>
  );
}
