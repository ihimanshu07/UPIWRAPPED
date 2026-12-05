'use client';

import { CardBody, CardFrame, CardLabel, Reveal, StatBlock } from '../CardFrame';
import { CountUp } from '../CountUp';
import { Amount } from '../Amount';
import { formatCount } from '@/lib/format';
import type { WrappedData } from '@/lib/analytics';

export function TopMerchantCard({ data }: { data: WrappedData }) {
  const top = data.topMerchantByCount;

  if (!top) {
    return (
      <CardFrame>
        <CardLabel>Your most-paid name</CardLabel>
        <CardBody>No payments to rank in this statement.</CardBody>
      </CardFrame>
    );
  }

  const average = top.total / top.count;

  // Cadence over the days the statement actually covers, not a hardcoded
  // year: 8 payments inside one November is once every three days, not once
  // every forty-six.
  const spanDays = data.range
    ? Math.max(
        1,
        Math.round((data.range.to.getTime() - data.range.from.getTime()) / 86_400_000) + 1,
      )
    : 365;
  const everyDays = Math.max(1, Math.round(spanDays / top.count));

  return (
    <CardFrame>
      <CardLabel>You paid this name the most</CardLabel>

      <Reveal>
        <p className="t-display-sm text-accent">{top.merchant}</p>
      </Reveal>

      <Reveal>
        <div className="grid grid-cols-3 gap-2.5">
          <StatBlock label="Times">
            <CountUp value={top.count} format={formatCount} delay={0.45} />
          </StatBlock>
          <StatBlock label="Total">
            <Amount value={top.total} />
          </StatBlock>
          <StatBlock label="Average">
            <Amount value={average} />
          </StatBlock>
        </div>
      </Reveal>

      <CardBody lead="That is loyalty, or a habit.">
        {everyDays === 1
          ? 'Roughly once a day, every day.'
          : `Roughly once every ${everyDays} days.`}
      </CardBody>
    </CardFrame>
  );
}
