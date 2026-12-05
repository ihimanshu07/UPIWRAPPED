'use client';

import { motion, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import { useEffect } from 'react';

interface Props {
  value: number;
  /** How to render the animating number. */
  format: (v: number) => string;
  /** Seconds to wait before starting, so it lands after the stagger. */
  delay?: number;
}

/**
 * Spring-driven count-up. The animating value lives in a MotionValue, so the
 * number updates without re-rendering React on every frame.
 *
 * Stiffness/damping are tuned to settle in roughly 1.2s.
 */
export function CountUp({ value, format, delay = 0 }: Props) {
  const reduced = useReducedMotion();
  const spring = useSpring(0, { stiffness: 55, damping: 20, mass: 1 });
  const text = useTransform(spring, (v) => format(v));

  useEffect(() => {
    if (reduced) {
      spring.jump(value);
      return;
    }
    spring.jump(0);
    const id = window.setTimeout(() => spring.set(value), delay * 1000);
    return () => window.clearTimeout(id);
  }, [value, delay, reduced, spring]);

  if (reduced) return <span>{format(value)}</span>;

  return <motion.span>{text}</motion.span>;
}
