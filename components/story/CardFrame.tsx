'use client';

import { motion, useReducedMotion } from 'framer-motion';
import type { ReactNode } from 'react';
import { motion as tokens } from '@/lib/design-tokens';

/**
 * Every card's layout and reveal choreography, in one place:
 * label first, then the key value, then the supporting line.
 */

export function CardFrame({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();

  // The section is a sizing container, so the big number on a card can be
  // measured against the card rather than against the browser window.
  return (
    <motion.section
      variants={{
        hidden: {},
        show: {
          transition: {
            staggerChildren: reduced ? 0 : tokens.stagger,
            delayChildren: reduced ? 0 : 0.12,
          },
        },
      }}
      initial="hidden"
      animate="show"
      style={{ containerType: 'inline-size' }}
      className={`flex h-full flex-col justify-end gap-7 px-gutter pb-8 pt-16 ${className}`}
    >
      {children}
    </motion.section>
  );
}

/** One revealed element. Wrap each of the (max 3) blocks on a card. */
export function Reveal({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();

  return (
    <motion.div
      variants={{
        // Same keys in both branches: a variant whose shape depends on a media
        // query renders differently on the server and the client.
        hidden: { opacity: 0, y: reduced ? 0 : tokens.slideY },
        show: {
          opacity: 1,
          y: 0,
          transition: reduced
            ? { duration: 0.3 }
            : { duration: tokens.cardIn, ease: tokens.ease },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/** The small uppercase eyebrow every card opens with. */
export function CardLabel({ children }: { children: ReactNode }) {
  return (
    <Reveal>
      <p className="t-label flex items-center gap-2">
        <span className="inline-block h-[5px] w-[5px] rounded-full bg-accent" />
        {children}
      </p>
    </Reveal>
  );
}

/**
 * The supporting line. Pass `lead` for the clause that should read bright —
 * the reference sets the first clause in white and lets the rest fall back to
 * muted, which is what keeps a two-sentence line from going flat.
 */
export function CardBody({
  children,
  lead,
}: {
  children?: ReactNode;
  lead?: ReactNode;
}) {
  return (
    <Reveal>
      <p className="t-body max-w-[330px] text-pretty">
        {lead ? <span className="text-paper">{lead} </span> : null}
        {children}
      </p>
    </Reveal>
  );
}

/** A raised stat block, used wherever a card shows a secondary figure. */
export function StatBlock({
  label,
  children,
  highlight = false,
  className = '',
}: {
  label: string;
  children: ReactNode;
  highlight?: boolean;
  className?: string;
}) {
  return (
    <div
      style={{ containerType: 'inline-size' }}
      className={`surface-card px-4 py-3.5 ${highlight ? 'bg-surfaceHi' : ''} ${className}`}
    >
      <p className="t-label mb-1.5">{label}</p>
      <p className={`text-[22px] leading-none ${highlight ? 'text-accent' : 'text-paper'}`}>
        {children}
      </p>
    </div>
  );
}
