/**
 * The single source of truth for the visual system.
 * tailwind.config.ts imports this file, so every colour / size / duration
 * used anywhere in the app traces back here. No hardcoded colours elsewhere.
 */

export const colors = {
  /** pure black page and card ground */
  ink: '#000000',
  /** the page behind the story frame on desktop, so the frame reads as an object */
  backdrop: '#08080A',
  /** a raised surface: stat blocks, chips, the drop zone */
  surface: '#121214',
  /** a slightly brighter surface for the one highlighted block on a card */
  surfaceHi: '#1A1A1D',
  /** off-white primary text */
  paper: '#F2F2F4',
  /** muted secondary text */
  muted: '#9A9AA3',
  /** the ONE accent colour */
  accent: '#24FF84',
  /** text sitting on the accent */
  accentInk: '#041209',
  /** 1px hairlines */
  hairline: 'rgba(242,244,248,0.09)',
  /** inactive track for progress bars and charts */
  track: 'rgba(242,244,248,0.12)',
} as const;

export const fontSize = {
  /** the one huge display size, for the single key number per card */
  display: ['clamp(60px, 30cqw, 116px)', { lineHeight: '0.86', letterSpacing: '-0.045em' }],
  /** a step down, for dates / names that are the key value but not numeric */
  displaySm: ['clamp(38px, 10.5vw, 64px)', { lineHeight: '0.95', letterSpacing: '-0.035em' }],
  /** small uppercase label */
  label: ['11px', { lineHeight: '1.2', letterSpacing: '0.14em' }],
  /** the one body size */
  body: ['16px', { lineHeight: '1.5', letterSpacing: '-0.005em' }],
} as const;

export const radius = {
  /** the story frame on desktop */
  frame: '30px',
  /** raised blocks inside a card */
  card: '18px',
  /** chips and small blocks */
  chip: '12px',
  /** buttons are fully rounded */
  pill: '999px',
} as const;

export const spacing = {
  /** horizontal gutter inside a story card */
  gutter: '26px',
  /** the 9:16 frame width on desktop */
  frame: '420px',
} as const;

export const motion = {
  /** card enter / exit */
  cardIn: 0.45,
  cardOut: 0.2,
  /** stagger between label -> number -> supporting text */
  stagger: 0.1,
  /** count-up spring duration target */
  countUp: 1.2,
  /** how long one story card holds before auto-advancing */
  cardDurationMs: 6000,
  /** y offset for the enter slide */
  slideY: 24,
  ease: [0.16, 1, 0.3, 1] as [number, number, number, number],
} as const;

/** The year the wrapped is about. Sample data is generated inside it. */
export const WRAPPED_YEAR = 2026;
