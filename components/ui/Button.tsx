'use client';

import type { ButtonHTMLAttributes } from 'react';

type Variant = 'accent' | 'ghost';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

const base =
  'inline-flex h-[52px] w-full items-center justify-center rounded-pill text-label transition-opacity duration-200 disabled:opacity-40';

const variants: Record<Variant, string> = {
  accent: 'bg-accent text-accentInk hover:opacity-90',
  ghost: 'border hairline bg-surface text-paper hover:opacity-75',
};

export function Button({ variant = 'accent', className = '', ...rest }: Props) {
  return <button className={`${base} ${variants[variant]} ${className}`} {...rest} />;
}
