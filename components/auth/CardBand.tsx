'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { useEffect, useState } from 'react';

/**
 * The front page's hero: two rows of miniature wrapped cards sliding past
 * each other in opposite directions, fading into the page below.
 *
 * An earlier version put this behind the whole screen. It read as a muddy
 * smear and fought the body copy, because the frame is only 420px wide and
 * there is nowhere for type to sit clear of it. Given its own band the cards
 * can stay crisp and fully coloured, and the type below keeps plain black.
 *
 * Only `transform` animates. Each row renders its tiles twice and shifts by
 * exactly -50%, which loops without a seam.
 */

type Tile =
  | { kind: 'stat'; label: string; value: string; accent?: boolean }
  | { kind: 'bars'; label: string; heights: number[]; accent?: boolean };

const TOP: Tile[] = [
  { kind: 'stat', label: 'You spent', value: '₹11,07,632' },
  { kind: 'stat', label: 'Most-paid', value: 'Swiggy', accent: true },
  { kind: 'bars', label: 'Month by month', heights: [38, 62, 45, 80, 54, 70, 42, 96, 58, 74] },
  { kind: 'stat', label: 'After dark', value: '71' },
  { kind: 'stat', label: 'Busiest', value: 'December', accent: true },
  { kind: 'stat', label: 'Kept', value: '₹97,847' },
];

const BOTTOM: Tile[] = [
  { kind: 'stat', label: 'Personality', value: 'Night Owl', accent: true },
  { kind: 'stat', label: 'Payments', value: '802' },
  { kind: 'bars', label: 'Where it went', heights: [96, 70, 48, 30, 22, 16] },
  { kind: 'stat', label: 'Top category', value: 'Food 30%' },
  { kind: 'stat', label: 'Peak hour', value: '11 PM', accent: true },
  { kind: 'stat', label: 'Names', value: '43' },
];

function TileCard({ tile }: { tile: Tile }) {
  const accent = tile.accent === true;

  return (
    <div
      className={`h-[86px] w-[152px] shrink-0 overflow-hidden rounded-card px-3.5 py-3 ${
        accent ? 'bg-accent' : 'bg-surface'
      }`}
    >
      <p
        className={`t-label mb-2 truncate text-[8px] tracking-[0.12em] ${
          accent ? 'text-accentInk/70' : ''
        }`}
      >
        {tile.label}
      </p>

      {tile.kind === 'bars' ? (
        <div className="flex h-9 items-end gap-[3px]">
          {tile.heights.map((h, i) => (
            <div
              key={i}
              className={`flex-1 rounded-t-[2px] ${h >= 90 ? 'bg-accent' : 'bg-paper/20'}`}
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
      ) : (
        <p
          className={`truncate text-[21px] leading-none tracking-[-0.03em] ${
            accent ? 'text-accentInk' : 'text-paper'
          }`}
        >
          {tile.value}
        </p>
      )}
    </div>
  );
}

function Row({
  tiles,
  direction,
  seconds,
}: {
  tiles: Tile[];
  direction: 1 | -1;
  seconds: number;
}) {
  const reduced = useReducedMotion();
  const doubled = [...tiles, ...tiles];
  const from = direction === 1 ? '-50%' : '0%';
  const to = direction === 1 ? '0%' : '-50%';

  return (
    <motion.div
      className="flex w-max gap-3"
      initial={{ x: from }}
      animate={reduced ? { x: from } : { x: [from, to] }}
      transition={
        reduced ? { duration: 0 } : { duration: seconds, repeat: Infinity, ease: 'linear' }
      }
    >
      {doubled.map((tile, i) => (
        <TileCard key={i} tile={tile} />
      ))}
    </motion.div>
  );
}

export function CardBand() {
  // Rendered after mount only. One row starts at x: -50%, which the server
  // writes as `transform: none` and the client as `translateX(-50%)` — a
  // hydration mismatch. The band is decorative and aria-hidden, so skipping
  // it server-side costs nothing and removes the whole class of problem. The
  // height is reserved either way, so nothing shifts.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <div aria-hidden className="relative h-[clamp(76px,15vh,190px)] shrink-0 overflow-hidden">
      {/* Tilted so the rows read as a passing reel rather than a table. */}
      {mounted ? (
        <div className="absolute inset-x-0 top-3 flex flex-col gap-3 [transform:rotate(-4deg)_scale(1.12)]">
          <Row tiles={TOP} direction={1} seconds={34} />
          <Row tiles={BOTTOM} direction={-1} seconds={42} />
        </div>
      ) : null}

      {/* Dissolve into the page: bottom first, then both edges. */}
      <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/45 to-transparent" />
      <div className="absolute inset-y-0 left-0 w-14 bg-gradient-to-r from-ink to-transparent" />
      <div className="absolute inset-y-0 right-0 w-14 bg-gradient-to-l from-ink to-transparent" />
    </div>
  );
}
