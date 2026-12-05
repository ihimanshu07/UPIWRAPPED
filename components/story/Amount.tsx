'use client';

import { CountUp } from './CountUp';
import { fitDisplay } from './fitDisplay';
import { useAppStore } from '@/lib/store';
import { formatAmount, maskAmount } from '@/lib/format';

interface Props {
  value: number;
  /** Animate up from zero. On by default for the one big number per card. */
  animate?: boolean;
  delay?: number;
  /** Hide the ₹ glyph, e.g. for counts. */
  bare?: boolean;
}

/**
 * The single place a rupee value is rendered. That is what makes
 * "Hide amounts" airtight: when it is on, the real digits are never put in
 * the DOM at all, so they cannot end up in an exported PNG either.
 */
export function Amount({ value, animate = false, delay = 0, bare = false }: Props) {
  const hidden = useAppStore((s) => s.hideAmounts);
  const symbol = bare ? '' : '₹';
  const text = symbol + (hidden ? maskAmount(formatAmount(value)) : formatAmount(value));

  // Sized against whichever box encloses it — the card for the one huge
  // number, a stat block for the small ones. A figure never overflows, and
  // one that already fits is left at the size the type scale asked for.
  const fit = fitDisplay(text);

  if (hidden) {
    return (
      <span aria-label="amount hidden" className="inline-block" style={fit}>
        {text}
      </span>
    );
  }

  if (!animate) {
    return (
      <span className="inline-block" style={fit}>
        {text}
      </span>
    );
  }

  return (
    <span className="inline-block" style={fit}>
      {symbol}
      <CountUp value={value} delay={delay} format={formatAmount} />
    </span>
  );
}
