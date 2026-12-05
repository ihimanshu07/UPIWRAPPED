'use client';

import { CardBody, CardFrame, CardLabel, Reveal } from '../CardFrame';
import { CountUp } from '../CountUp';
import { formatCount, formatLongDate } from '@/lib/format';
import { WRAPPED_YEAR } from '@/lib/design-tokens';
import type { WrappedData } from '@/lib/analytics';

export function IntroCard({ data }: { data: WrappedData }) {
  // A statement is not always a year — say what it really covers.
  const period = data.period.label || String(data.year ?? WRAPPED_YEAR);

  return (
    <CardFrame>
      <CardLabel>{data.period.kind === 'year' ? 'Year in review' : 'Your wrapped'}</CardLabel>

      <Reveal>
        <h2 className="t-display-sm text-paper">
          Your <span className="t-em text-accent">{period}</span>
          <br />
          in UPI.
        </h2>
      </Reveal>

      <Reveal>
        <div className="flex items-end gap-3">
          <span className="text-[64px] font-semibold leading-[0.85] tracking-[-0.04em] text-paper">
            <CountUp value={data.transactionCount} format={formatCount} delay={0.35} />
          </span>
          <span className="t-body pb-1.5">payments</span>
        </div>
      </Reveal>

      <CardBody lead="Read right here, on your device.">
        {data.range
          ? `${formatLongDate(data.range.from)} to ${formatLongDate(data.range.to)}.`
          : 'Nothing was uploaded anywhere.'}
      </CardBody>
    </CardFrame>
  );
}
