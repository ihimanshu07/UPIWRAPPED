'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { useCallback } from 'react';
import { DropZone } from './DropZone';
import { ParseProgress } from './ParseProgress';
import { Button } from '../ui/Button';
import { useAppStore } from '@/lib/store';
import { firstName } from '@/lib/auth';
import { generateSampleTransactions } from '@/lib/sampleData';
import { loadCsv, ParseError, parseWithAdapters } from '@/lib/parsers';
import { motion as tokens } from '@/lib/design-tokens';

/**
 * One transaction is enough to render cards. The story adapts to whatever
 * period the statement actually covers — a month, a quarter or a year — so
 * there is no reason to demand a full year's worth.
 */
const MIN_TRANSACTIONS = 1;

export function UploadScreen() {
  const reduced = useReducedMotion();
  const status = useAppStore((s) => s.status);
  const progress = useAppStore((s) => s.progress);
  const error = useAppStore((s) => s.error);
  const startParsing = useAppStore((s) => s.startParsing);
  const setTransactions = useAppStore((s) => s.setTransactions);
  const setProgress = useAppStore((s) => s.setProgress);
  const setError = useAppStore((s) => s.setError);
  const needsMapping = useAppStore((s) => s.needsMapping);
  const name = firstName(useAppStore((s) => s.user));
  const signOut = useAppStore((s) => s.signOut);

  const busy = status === 'parsing';

  const useSample = useCallback(() => {
    startParsing('sample');
    setProgress(0.4);
    window.setTimeout(() => setProgress(0.8), 120);
    window.setTimeout(() => {
      setTransactions(generateSampleTransactions(), 'sample');
    }, 320);
  }, [startParsing, setProgress, setTransactions]);

  const onFile = useCallback(
    async (file: File) => {
      const name = file.name.toLowerCase();
      const isCsv = name.endsWith('.csv') || file.type === 'text/csv';
      const isPdf = name.endsWith('.pdf') || file.type === 'application/pdf';

      if (!isCsv && !isPdf) {
        setError(
          'That file type is not supported. Upload your statement as a CSV or a PDF.',
        );
        return;
      }

      startParsing(isPdf ? 'pdf' : 'csv');

      try {
        // pdfjs is ~350 KB, so it only loads when a PDF is actually dropped.
        const load = isPdf
          ? await (await import('@/lib/parsers/pdf')).loadPdf(file, setProgress)
          : await loadCsv(file, setProgress);

        const result = parseWithAdapters(load);

        if (!result) {
          if (isPdf) {
            setError(
              'We read that PDF but could not line up its columns. A CSV export will work better.',
            );
            return;
          }
          needsMapping(load, 'csv');
          return;
        }

        if (result.transactions.length < MIN_TRANSACTIONS) {
          setError(
            'We could not find any transactions in that file. Check that it is a statement export rather than a summary.',
          );
          return;
        }

        setTransactions(result.transactions, isPdf ? 'pdf' : 'csv', result.skipped);
      } catch (err) {
        // ParseError messages are written for the user. Anything else is a
        // real fault: show something human, but put the cause in the console
        // so it is debuggable instead of silently swallowed.
        if (!(err instanceof ParseError)) console.error('[upi-wrapped] parse failed', err);
        setError(
          err instanceof ParseError
            ? err.message
            : 'We could not read that file. Try exporting it again.',
        );
      }
    },
    [startParsing, setProgress, setTransactions, needsMapping, setError],
  );

  const container = {
    hidden: {},
    show: {
      transition: { staggerChildren: reduced ? 0 : tokens.stagger, delayChildren: 0.1 },
    },
  };

  // Both branches declare the same keys on purpose. Changing the *shape* of a
  // variant based on a media query makes the server and the first client
  // render disagree, which React reports as a hydration mismatch.
  const item = {
    hidden: { opacity: 0, y: reduced ? 0 : tokens.slideY },
    show: {
      opacity: 1,
      y: 0,
      transition: reduced
        ? { duration: 0.3 }
        : { duration: tokens.cardIn, ease: tokens.ease },
    },
  };

  return (
    <motion.div
      className="flex h-full flex-col"
      exit={{ opacity: 0 }}
      transition={{ duration: tokens.cardOut, ease: 'easeOut' }}
    >
      <div className="h-px w-full">{busy ? <ParseProgress progress={progress} /> : null}</div>

      <motion.div
        variants={container}
        initial="hidden"
        animate="show"
        className="flex flex-1 flex-col justify-between px-gutter pb-10 pt-12"
      >
        <motion.div variants={item} className="flex items-center justify-between gap-3">
          <p className="t-label flex items-center gap-2">
            <span className="inline-block h-[5px] w-[5px] rounded-full bg-accent" />
            UPI Wrapped
          </p>

          {name ? (
            <button
              onClick={signOut}
              className="t-label rounded-pill bg-surface px-3 py-1.5 text-paper transition-opacity hover:opacity-70"
            >
              {name} &middot; Sign out
            </button>
          ) : null}
        </motion.div>

        <div className="space-y-5">
          <motion.h1 variants={item} className="t-display-sm text-paper">
            {/* No year here. The period comes from the file, which may be a
                single month, and announcing "2026" before anything is read
                was wrong as often as it was right. Card 1 states the real
                range once the statement is in. */}
            {name ? `${name}'s` : 'Your'}{' '}
            <span className="t-em text-accent">spending</span>
            <br />
            in UPI.
          </motion.h1>

          <motion.p variants={item} className="t-body max-w-[310px] text-pretty">
            <span className="text-paper">Nine cards from your statement.</span> Read in
            your browser, shareable as an image.
          </motion.p>
        </div>

        <motion.div variants={item} className="space-y-3">
          <DropZone
            accept=".csv,.pdf,text/csv,application/pdf"
            onFile={onFile}
            disabled={busy}
          />

          <Button onClick={useSample} disabled={busy}>
            {busy ? 'Reading your statement…' : 'Try with sample data'}
          </Button>

          {error ? (
            <p
              role="alert"
              className="rounded-chip bg-surface px-3.5 py-3 text-[13px] leading-snug text-accent"
            >
              {error}
            </p>
          ) : null}

          <p className="t-body flex items-center justify-center gap-2 pt-1 text-[13px]">
            <span className="inline-block h-[5px] w-[5px] rounded-full bg-accent" />
            Your file never leaves your device.
          </p>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}
