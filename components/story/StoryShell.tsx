'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ProgressBars } from './ProgressBars';
import { SignInSheet } from '../auth/SignInSheet';
import { STORY_CARDS } from './cards';
import { useStoryNav } from '@/lib/hooks/useStoryNav';
import { useAppStore } from '@/lib/store';
import { buildWrapped } from '@/lib/analytics';
import { cardFilename, cardToBlob, nextPaint, shareBlob } from '@/lib/share';
import { motion as tokens } from '@/lib/design-tokens';

export function StoryShell({ initialCard }: { initialCard?: number | null }) {
  const transactions = useAppStore((s) => s.transactions);
  const hideAmounts = useAppStore((s) => s.hideAmounts);
  const toggleHideAmounts = useAppStore((s) => s.toggleHideAmounts);
  const reset = useAppStore((s) => s.reset);
  const user = useAppStore((s) => s.user);

  const reduced = useReducedMotion();
  const captureRef = useRef<HTMLDivElement>(null);
  const [sharing, setSharing] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [askingToSignIn, setAskingToSignIn] = useState(false);

  // Computed once per statement, not per card.
  const data = useMemo(() => buildWrapped(transactions), [transactions]);

  const { index, next, paused, manuallyPaused, setManuallyPaused, handlers } =
    useStoryNav({
      count: STORY_CARDS.length,
      initialIndex: initialCard ? initialCard - 1 : 0,
    });

  const card = STORY_CARDS[index];
  // The summary card is the end of the story: it holds instead of advancing.
  const isLast = index === STORY_CARDS.length - 1;
  const timerPaused = paused || sharing || isLast || askingToSignIn;

  /** The actual export. Only reached once there is an account. */
  const exportCard = useCallback(async () => {
    const node = captureRef.current;
    if (!node || sharing) return;

    setSharing(true);
    setShareNote(null);
    try {
      await nextPaint();
      const blob = await cardToBlob(node);
      const outcome = await shareBlob(blob, cardFilename(card.id, data.year));
      if (outcome === 'downloaded') setShareNote('Saved to your downloads.');
      else if (outcome === 'shared') setShareNote('Shared.');
    } catch {
      setShareNote('That image could not be created. Try again.');
    } finally {
      setSharing(false);
    }
  }, [card.id, data.year, sharing]);

  // Sharing is the only thing here that produces something for other people,
  // so it is the only thing that asks who you are.
  const share = useCallback(() => {
    if (!user) {
      setShareNote(null);
      setAskingToSignIn(true);
      return;
    }
    void exportCard();
  }, [user, exportCard]);

  // Signing in from the sheet carries straight on into the share that
  // triggered it, so nobody has to press the button twice.
  const onSignedIn = useCallback(() => {
    setAskingToSignIn(false);
    void exportCard();
  }, [exportCard]);

  const enter = { opacity: 0, y: reduced ? 0 : tokens.slideY };
  const center = { opacity: 1, y: 0 };
  const exit = {
    opacity: 0,
    transition: { duration: tokens.cardOut, ease: 'easeOut' as const },
  };

  return (
    <motion.div
      className="relative flex h-full flex-col"
      exit={{ opacity: 0 }}
      transition={{ duration: tokens.cardOut }}
    >
      <ProgressBars
        count={STORY_CARDS.length}
        index={index}
        durationMs={tokens.cardDurationMs}
        paused={timerPaused}
        onComplete={next}
      />

      {/* Everything inside this node is what gets exported. */}
      <div ref={captureRef} className="relative flex min-h-0 flex-1 flex-col bg-ink">
        <div
          className="relative min-h-0 flex-1 touch-pan-y select-none"
          {...handlers}
          role="group"
          aria-label={`${card.title}. Card ${index + 1} of ${STORY_CARDS.length}.`}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={card.id}
              initial={enter}
              animate={center}
              exit={exit}
              transition={{
                duration: reduced ? 0.25 : tokens.cardIn,
                ease: tokens.ease,
              }}
              className="absolute inset-0"
            >
              <card.Component data={data} />
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="flex items-center gap-2 px-gutter pb-6 pt-3">
          <span className="inline-block h-[5px] w-[5px] rounded-full bg-accent" />
          <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-muted">
            UPI Wrapped
          </span>
        </div>
      </div>

      {/* Announce card changes for screen readers without moving focus. */}
      <p className="sr-only" aria-live="polite">
        {`${card.title}. Card ${index + 1} of ${STORY_CARDS.length}.`}
      </p>

      <AnimatePresence>
        {askingToSignIn ? (
          <SignInSheet
            key="signin"
            onSignedIn={onSignedIn}
            onDismiss={() => setAskingToSignIn(false)}
          />
        ) : null}
      </AnimatePresence>

      <StoryControls
        hideAmounts={hideAmounts}
        onToggleAmounts={toggleHideAmounts}
        onShare={share}
        sharing={sharing}
        note={shareNote}
        paused={manuallyPaused}
        onTogglePause={() => setManuallyPaused((p) => !p)}
        onReset={reset}
      />
    </motion.div>
  );
}

interface ControlProps {
  hideAmounts: boolean;
  onToggleAmounts: () => void;
  onShare: () => void;
  sharing: boolean;
  note: string | null;
  paused: boolean;
  onTogglePause: () => void;
  onReset: () => void;
}

function StoryControls({
  hideAmounts,
  onToggleAmounts,
  onShare,
  sharing,
  note,
  paused,
  onTogglePause,
  onReset,
}: ControlProps) {
  return (
    <div className="px-gutter pb-6">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onShare}
          disabled={sharing}
          className="h-[46px] flex-1 rounded-pill bg-accent text-label text-accentInk transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {sharing ? 'Rendering…' : 'Share this card'}
        </button>

        <button
          type="button"
          onClick={onToggleAmounts}
          aria-pressed={hideAmounts}
          className={`h-[46px] rounded-pill px-4 text-label transition-colors ${
            hideAmounts ? 'bg-surfaceHi text-paper' : 'bg-surface text-muted hover:text-paper'
          }`}
        >
          {hideAmounts ? 'Amounts off' : 'Hide amounts'}
        </button>
      </div>

      <div className="mt-3.5 flex items-center justify-between">
        <button
          type="button"
          onClick={onTogglePause}
          aria-pressed={paused}
          className="text-label text-muted transition-colors hover:text-paper"
        >
          {paused ? 'Resume' : 'Pause'}
        </button>

        <p aria-live="polite" className="text-label text-accent">
          {note}
        </p>

        <button
          type="button"
          onClick={onReset}
          className="text-label text-muted transition-colors hover:text-paper"
        >
          Start over
        </button>
      </div>
    </div>
  );
}
