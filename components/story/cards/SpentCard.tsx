'use client';

import { CardFrame, CardLabel, Reveal, StatBlock } from '../CardFrame';
import { Amount } from '../Amount';
import type { WrappedData } from '@/lib/analytics';

export function SpentCard({ data }: { data: WrappedData }) {
  const net = data.totalReceived - data.totalSpent;

  // A debits-only export (plenty of bank CSVs are) has nothing to net
  // against. Calling that "overspent" would be a judgement the data cannot
  // support, so show the count instead.
  const noCredits = data.totalReceived === 0;

  return (
    <CardFrame>
      <CardLabel>You spent</CardLabel>

      <Reveal>
        <p className="t-display text-accent">
          <Amount value={data.totalSpent} animate delay={0.3} />
        </p>
      </Reveal>

      <Reveal>
        <div className="grid grid-cols-2 gap-2.5">
          {noCredits ? (
            <StatBlock label="Payments">{data.debitCount}</StatBlock>
          ) : (
            <StatBlock label="Received">
              <Amount value={data.totalReceived} />
            </StatBlock>
          )}

          {noCredits ? (
            <StatBlock label="Average" highlight>
              <Amount value={data.average} />
            </StatBlock>
          ) : (
            <StatBlock label={net >= 0 ? 'Kept' : 'Overspent'} highlight>
              <Amount value={Math.abs(net)} />
            </StatBlock>
          )}
        </div>
      </Reveal>
    </CardFrame>
  );
}
