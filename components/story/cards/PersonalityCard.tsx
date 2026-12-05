'use client';

import { useMemo } from 'react';
import { CardBody, CardFrame, CardLabel, Reveal } from '../CardFrame';
import { getPersonality } from '@/lib/personality';
import type { WrappedData } from '@/lib/analytics';

export function PersonalityCard({ data }: { data: WrappedData }) {
  const personality = useMemo(() => getPersonality(data), [data]);

  // Set the last word of the title in serif italic, the way the reference
  // emphasises one word inside a headline.
  const words = personality.title.split(' ');
  const last = words.pop() ?? '';
  const first = words.join(' ');

  return (
    <CardFrame>
      <CardLabel>Your money personality</CardLabel>

      <Reveal>
        <p className="t-display-sm text-paper">
          {first ? `${first} ` : ''}
          <span className="t-em text-accent">{last}</span>
        </p>
      </Reveal>

      <CardBody lead={personality.reason} />
    </CardFrame>
  );
}
