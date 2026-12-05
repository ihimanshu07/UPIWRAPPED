'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { useCallback, useState } from 'react';
import { GoogleMark } from './GoogleMark';
import { Button } from '../ui/Button';
import { AuthError, signInWithGoogle } from '@/lib/auth';
import { useAppStore } from '@/lib/store';
import { motion as tokens } from '@/lib/design-tokens';

/**
 * Asks for a Google account before a card leaves the device.
 *
 * Sharing is the one action in this app that produces something meant for
 * other people, so it is the one action worth attaching a name to. Reading
 * your own wrapped still needs no account at all, and the Google script is
 * still only fetched when someone taps the button here.
 */
export function SignInSheet({
  onSignedIn,
  onDismiss,
}: {
  onSignedIn: () => void;
  onDismiss: () => void;
}) {
  const reduced = useReducedMotion();
  const signIn = useAppStore((s) => s.signIn);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onGoogle = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      signIn(await signInWithGoogle());
      onSignedIn();
    } catch (err) {
      if (!(err instanceof AuthError)) console.error('[upi-wrapped] sign-in failed', err);
      setError(err instanceof AuthError ? err.message : 'Sign-in failed. Try again.');
      setBusy(false);
    }
  }, [signIn, onSignedIn]);

  return (
    <motion.div
      className="absolute inset-0 z-20 flex flex-col justify-end"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0.15 : 0.25, ease: 'easeOut' }}
      role="dialog"
      aria-modal="true"
      aria-label="Sign in to share"
    >
      {/* Tapping away is the same as "Not now". */}
      <button
        type="button"
        aria-label="Close"
        onClick={onDismiss}
        className="absolute inset-0 cursor-default bg-ink/80"
      />

      <motion.div
        className="relative rounded-t-frame border-t hairline bg-surface px-gutter pb-8 pt-7"
        initial={{ y: reduced ? 0 : 40, opacity: reduced ? 0 : 1 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: reduced ? 0 : 40, opacity: 0 }}
        transition={{ duration: reduced ? 0.15 : 0.32, ease: tokens.ease }}
      >
        <p className="t-label flex items-center gap-2">
          <span className="inline-block h-[5px] w-[5px] rounded-full bg-accent" />
          One step
        </p>

        <h2 className="t-display-sm mt-4 text-paper">
          Sign in to <span className="t-em text-accent">share</span>.
        </h2>

        <p className="t-body mt-4 max-w-[300px] text-pretty">
          <span className="text-paper">Reading your wrapped needs no account.</span>{' '}
          Sharing a card does — it is the only part that leaves your device.
        </p>

        <div className="mt-7 space-y-3">
          {error ? (
            <p
              role="alert"
              className="rounded-chip bg-surfaceHi px-3.5 py-3 text-[13px] leading-snug text-accent"
            >
              {error}
            </p>
          ) : null}

          <Button onClick={onGoogle} disabled={busy} className="gap-2.5">
            <GoogleMark className="h-[17px] w-[17px]" />
            {busy ? 'Opening Google…' : 'Continue with Google'}
          </Button>

          <button
            type="button"
            onClick={onDismiss}
            disabled={busy}
            className="t-label h-11 w-full text-center text-muted transition-opacity hover:text-paper disabled:opacity-40"
          >
            Not now
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
