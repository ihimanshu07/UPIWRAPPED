'use client';

import { CardBody, CardFrame, CardLabel, Reveal, StatBlock } from '../CardFrame';
import { CountUp } from '../CountUp';
import { Amount } from '../Amount';
import { fitDisplay } from '../fitDisplay';
import { formatCount } from '@/lib/format';
import type { WrappedData } from '@/lib/analytics';

function hourLabel(hour: number): string {
  if (hour === 0) return '12 AM';
  if (hour < 12) return `${hour} AM`;
  if (hour === 12) return '12 PM';
  return `${hour - 12} PM`;
}

export function LateNightCard({ data }: { data: WrappedData }) {
  const { count, total, percent, topMerchant, peakHour } = data.lateNight;

  if (count === 0) {
    return (
      <CardFrame>
        <CardLabel>After dark</CardLabel>
        <Reveal>
          <p className="t-display-sm text-paper">Nothing at all.</p>
        </Reveal>
        <CardBody lead="Not one payment between 11 PM and 4 AM.">
          You sleep like a person with a routine.
        </CardBody>
      </CardFrame>
    );
  }

  return (
    <CardFrame>
      <CardLabel>After dark · 11 PM to 4 AM</CardLabel>

      <Reveal>
        <div className="flex items-end gap-3">
          <span
            className="t-display inline-block text-paper"
            style={fitDisplay(formatCount(count))}
          >
            <CountUp value={count} format={formatCount} delay={0.3} />
          </span>
          <span className="t-body pb-3">payments</span>
        </div>
      </Reveal>

      <Reveal>
        <div className="grid grid-cols-3 gap-2.5">
          <StatBlock label="Of spend">{Math.round(percent)}%</StatBlock>
          <StatBlock label="Total">
            <Amount value={total} />
          </StatBlock>
          <StatBlock label="Peak" highlight>
            {peakHour !== null ? hourLabel(peakHour) : '—'}
          </StatBlock>
        </div>
      </Reveal>

      {topMerchant ? (
        <CardBody lead={`Mostly ${topMerchant.merchant}.`}>
          {topMerchant.count} of them, while the city slept.
        </CardBody>
      ) : null}
    </CardFrame>
  );
}
