'use client';

import { useMemo } from 'react';
import { CardFrame, CardLabel, Reveal, StatBlock } from '../CardFrame';
import { Amount } from '../Amount';
import { getPersonality } from '@/lib/personality';
import { formatCount, monthShortName } from '@/lib/format';
import type { WrappedData } from '@/lib/analytics';
import { WRAPPED_YEAR } from '@/lib/design-tokens';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function SummaryCard({ data }: { data: WrappedData }) {
  const personality = useMemo(() => getPersonality(data), [data]);
  const period = data.period.label || String(data.year ?? WRAPPED_YEAR);
  const topCategory = data.topCategories[0];
  const busiestWeekday =
    data.weekdayExtremes.busiest === null ? null : WEEKDAYS[data.weekdayExtremes.busiest];

  return (
    <CardFrame>
      <CardLabel>{period} wrapped</CardLabel>

      <Reveal>
        <p className="t-display-sm text-paper">
          {/* No article. Most titles are noun phrases that read well with
              "The", but the fallback is built as "<Category> First", and
              "The Food First" is not English. The bare title works for
              every shape, and matches how card 8 states it. */}
          <span className="t-em text-accent">{personality.title}</span>
        </p>
      </Reveal>

      <Reveal>
        <div className="grid grid-cols-2 gap-2.5">
          <StatBlock label="Spent" highlight>
            <Amount value={data.totalSpent} />
          </StatBlock>
          <StatBlock label="Payments">{formatCount(data.transactionCount)}</StatBlock>
          <StatBlock label="Top category">
            {topCategory ? `${topCategory.category} ${Math.round(topCategory.percent)}%` : '—'}
          </StatBlock>
          <StatBlock label={data.period.kind === 'month' ? 'Busiest day' : 'Busiest month'}>
            {data.period.kind === 'month'
              ? busiestWeekday ?? '—'
              : data.busiestMonth
                ? monthShortName(data.busiestMonth.month)
                : '—'}
          </StatBlock>
        </div>
      </Reveal>

      <Reveal>
        <p className="t-body text-[13px]">
          <span className="text-paper">{data.uniqueMerchants} different names</span> across{' '}
          {data.activeDays} active days.
        </p>
      </Reveal>
    </CardFrame>
  );
}
