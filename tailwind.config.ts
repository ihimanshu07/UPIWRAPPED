import type { Config } from 'tailwindcss';
import { colors, fontSize, radius, spacing } from './lib/design-tokens';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: colors.ink,
        backdrop: colors.backdrop,
        surface: colors.surface,
        surfaceHi: colors.surfaceHi,
        paper: colors.paper,
        muted: colors.muted,
        accent: colors.accent,
        accentInk: colors.accentInk,
        hairline: colors.hairline,
        track: colors.track,
      },
      fontSize: fontSize as unknown as Record<
        string,
        [string, { lineHeight: string; letterSpacing: string }]
      >,
      borderRadius: {
        frame: radius.frame,
        card: radius.card,
        chip: radius.chip,
        pill: radius.pill,
      },
      maxWidth: {
        frame: spacing.frame,
      },
      spacing: {
        gutter: spacing.gutter,
      },
      fontFamily: {
        sans: ['var(--font-geist-sans)', 'Inter', 'system-ui', 'sans-serif'],
        // High-contrast serif, used in italic for one emphasised word per card.
        // A system stack on purpose: no webfont means no third-party request
        // and nothing extra to download.
        serif: ['Didot', '"Bodoni MT"', '"Playfair Display"', 'Georgia', 'ui-serif', 'serif'],
      },
      borderColor: {
        DEFAULT: colors.hairline,
      },
    },
  },
  plugins: [],
};

export default config;
