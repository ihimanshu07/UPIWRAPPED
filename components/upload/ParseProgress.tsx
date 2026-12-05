'use client';

import { motion } from 'framer-motion';

/** The thin 1px line that fills while a file is being parsed. */
export function ParseProgress({ progress }: { progress: number }) {
  return (
    <div className="h-px w-full bg-track" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Parsing statement">
      <motion.div
        className="h-px origin-left bg-accent"
        initial={{ scaleX: 0 }}
        animate={{ scaleX: Math.max(0.02, Math.min(1, progress)) }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
        style={{ width: '100%' }}
      />
    </div>
  );
}
