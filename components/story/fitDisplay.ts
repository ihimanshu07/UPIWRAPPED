import type { CSSProperties } from 'react';
import { displayWidthEm } from '@/lib/format';

/**
 * Keeps the one huge number on a card inside the card.
 *
 * The display size used to be a `vw` clamp, but the frame stops growing at
 * 420px while the window does not, so on a desktop window a seven-figure
 * total ran straight off the edge. These styles size the number against the
 * card (`cqw`, from the container context on CardFrame) and against its own
 * measured width, and `1em` keeps the result from ever exceeding the size the
 * type scale asked for. The result is pure CSS, so it is identical on the
 * server and the client and it is already correct in the first painted frame
 * — no measure-then-resize flash, and nothing to go wrong in the PNG export.
 */
export function fitDisplay(text: string): CSSProperties {
  // 97% rather than 100%: the advance table is accurate to about a percent,
  // and a number flush against the gutter looks like a mistake either way.
  const em = displayWidthEm(text);
  return { fontSize: `min(1em, calc(97cqw / ${em.toFixed(3)}))` };
}
