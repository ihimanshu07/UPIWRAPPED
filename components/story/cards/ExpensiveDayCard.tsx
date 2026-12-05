'use client';

import { CardBody, CardFrame, CardLabel, Reveal, StatBlock } from '../CardFrame';
import { Amount } from '../Amount';
import { formatWeekday } from '@/lib/format';
import type { WrappedData } from '@/lib/analytics';

export function ExpensiveDayCard({ data }: { data: WrappedData }) {
  const day = data.mostExpensiveDay;

  if (!day) {
    return (
      <CardFrame>
        <CardLabel>Your most expensive day</CardLabel>
        <CardBody>No spending to rank this year.</CardBody>
      </CardFrame>
    );
  }

  const largest = day.largest;
  const dayNumber = day.date.getDate();
  const month = new Intl.DateTimeFormat('en-IN', { month: 'long' }).format(day.date);

  return (
    <CardFrame>
      <CardLabel>Your most expensive day</CardLabel>

      <Reveal>
        <div>
          <p className="t-display-sm text-paper">
            {dayNumber} <span className="t-em text-accent">{month}</span>
          </p>
          <p className="t-label mt-2.5">{formatWeekday(day.date)}</p>
        </div>
      </Reveal>

      <Reveal>
        <div className="grid grid-cols-2 gap-2.5">
          <StatBlock label="That day" highlight>
            <Amount value={day.total} />
          </StatBlock>
          <StatBlock label={`${day.count} payment${day.count === 1 ? '' : 's'}`}>
            {largest ? largest.merchant : '—'}
          </StatBlock>
        </div>
      </Reveal>

      {largest ? (
        <CardBody lead={`${largest.merchant} took the biggest bite.`}>
          <Amount value={largest.amount} /> in one go.
        </CardBody>
      ) : null}
    </CardFrame>
  );
}
