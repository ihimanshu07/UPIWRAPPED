'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { useCallback, useState } from 'react';
import { CardBand } from './CardBand';
import { GoogleMark } from './GoogleMark';
import { KineticWord } from './KineticWord';
import { Button } from '../ui/Button';
import { AuthError, signInWithGoogle } from '@/lib/auth';
import { useAppStore } from '@/lib/store';
import { motion as tokens } from '@/lib/design-tokens';

/**
 * The first screen: sign in, or don't.
 *
 * "Or don't" is load-bearing. An account is a convenience — it puts a name on
 * the cards — and the app's actual promise is that your statement never
 * leaves the device. So the skip path is a peer of the Google button, not
 * fine print, and the Google script is fetched only if you tap Google.
 */
export function AuthScreen() {
  const reduced = useReducedMotion();
  const signIn = useAppStore((s) => s.signIn);
  const skip = useAppStore((s) => s.continueWithoutAccount);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onGoogle = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      signIn(await signInWithGoogle());
    } catch (err) {
      if (!(err instanceof AuthError)) console.error('[upi-wrapped] sign-in failed', err);
      setError(
        err instanceof AuthError ? err.message : 'Sign-in failed. Try again.',
      );
      setBusy(false);
    }
  }, [signIn]);

  const container = {
    hidden: {},
    show: {
      transition: { staggerChildren: reduced ? 0 : tokens.stagger, delayChildren: 0.12 },
    },
  };

  // Same keys in both branches: a variant whose shape depends on a media
  // query desynchronises the server and client renders.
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
      className="relative flex h-full flex-col"
      exit={{ opacity: 0 }}
      transition={{ duration: tokens.cardOut, ease: 'easeOut' }}
    >
      <CardBand />

      <motion.div
        variants={container}
        initial="hidden"
        animate="show"
        className="relative flex min-h-0 flex-1 flex-col justify-between overflow-y-auto px-gutter pb-6 pt-1 text-center"
      >
        <motion.p
          variants={item}
          className="t-label flex items-center justify-center gap-2"
        >
          <span className="inline-block h-[5px] w-[5px] rounded-full bg-accent" />
          UPI Wrapped
        </motion.p>

        {/* Centred over the mosaic: this screen is a cover, not a story card. */}
        <div className="space-y-4">
          <motion.h1 variants={item} className="t-display-sm text-balance text-paper">
            A year of
            <br />
            spending,
            <br />
            <KineticWord words={['replayed.', 'in nine cards.', 'made yours.']} />
          </motion.h1>

          <motion.p
            variants={item}
            className="t-body mx-auto max-w-[290px] text-pretty"
          >
            <span className="text-paper">Put your name on it</span>, or skip straight
            to your statement.
          </motion.p>
        </div>

        <motion.div variants={item} className="space-y-3">
          {error ? (
            <p
              role="alert"
              className="rounded-chip bg-surface px-3.5 py-3 text-left text-[13px] leading-snug text-accent"
            >
              {error}
            </p>
          ) : null}

          {/*
            Rendered even when NEXT_PUBLIC_GOOGLE_CLIENT_ID is missing. An
            unconfigured deployment is a developer's problem, not something to
            put in front of every visitor; signInWithGoogle() says so in the
            error row if anyone taps it.
          */}
          <Button
            variant="ghost"
            onClick={onGoogle}
            disabled={busy}
            className="gap-2.5"
          >
            <GoogleMark className="h-[17px] w-[17px]" />
            {busy ? 'Opening Google…' : 'Continue with Google'}
          </Button>

          {/*
            A quieter treatment than the Google pill, but still a full-width
            target: skipping is a first-class choice, not a consolation.
          */}
          <button
            onClick={skip}
            disabled={busy}
            className="t-label h-11 w-full text-center text-muted transition-opacity hover:text-paper disabled:opacity-40"
          >
            Continue without an account
          </button>

          <p className="t-body text-center text-[13px] leading-snug">
            <span className="mr-2 inline-block h-[5px] w-[5px] -translate-y-[3px] rounded-full bg-accent align-middle" />
            Your statement never leaves your device.
          </p>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}
