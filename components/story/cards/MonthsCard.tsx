'use client';

import { CardBody, CardFrame, CardLabel, Reveal, StatBlock } from '../CardFrame';
import { ColumnChart } from '../Bar';
import { monthLongName, monthShortName } from '@/lib/format';
import type { WrappedData } from '@/lib/analytics';

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAY_LONG = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

/**
 * Two shapes, one card. A statement covering several months gets the 12-month
 * chart; a single-month statement gets a day-of-week chart instead, because
 * eleven empty columns tell you nothing.
 */
export function MonthsCard({ data }: { data: WrappedData }) {
  if (data.period.kind === 'month') return <WeekdayVariant data={data} />;
  return <MonthVariant data={data} />;
}

function MonthVariant({ data }: { data: WrappedData }) {
  const { months, busiestMonth, quietestMonth } = data;
  const sameMonth = busiestMonth?.month === quietestMonth?.month;

  return (
    <CardFrame>
      <CardLabel>Your year, month by month</CardLabel>

      <Reveal>
        <ColumnChart
          values={months.map((m) => m.count)}
          highlightIndex={busiestMonth?.month ?? null}
          dimIndex={sameMonth ? null : quietestMonth?.month ?? null}
          labels={months.map((m) => monthShortName(m.month))}
        />
      </Reveal>

      {busiestMonth ? (
        <>
          <Reveal>
            <div className="grid grid-cols-2 gap-2.5">
              <StatBlock label="Busiest" highlight>
                {monthLongName(busiestMonth.month)}
              </StatBlock>
              <StatBlock label="Quietest">
                {quietestMonth && !sameMonth ? monthLongName(quietestMonth.month) : '—'}
              </StatBlock>
            </div>
          </Reveal>

          {quietestMonth && !sameMonth ? (
            <CardBody lead={`${busiestMonth.count} payments at the peak.`}>
              Down to {quietestMonth.count} at the quietest.
            </CardBody>
          ) : null}
        </>
      ) : (
        <CardBody>No monthly pattern to show yet.</CardBody>
      )}
    </CardFrame>
  );
}

function WeekdayVariant({ data }: { data: WrappedData }) {
  const { counts } = data.weekday;
  const { busiest, quietest } = data.weekdayExtremes;
  const same = busiest === quietest;

  return (
    <CardFrame>
      <CardLabel>Your month, day by day</CardLabel>

      <Reveal>
        <ColumnChart
          values={counts}
          highlightIndex={busiest}
          dimIndex={same ? null : quietest}
          labels={WEEKDAY_SHORT}
        />
      </Reveal>

      {busiest !== null ? (
        <>
          <Reveal>
            <div className="grid grid-cols-2 gap-2.5">
              <StatBlock label="Busiest day" highlight>
                {WEEKDAY_LONG[busiest]}
              </StatBlock>
              <StatBlock label="Quietest day">
                {quietest !== null && !same ? WEEKDAY_LONG[quietest] : '—'}
              </StatBlock>
            </div>
          </Reveal>

          <CardBody lead={`${counts[busiest]} payments on a ${WEEKDAY_LONG[busiest]}.`}>
            {Math.round(data.weekday.weekendPercent)}% of your spending landed on a weekend.
          </CardBody>
        </>
      ) : (
        <CardBody>No daily pattern to show yet.</CardBody>
      )}
    </CardFrame>
  );
}
