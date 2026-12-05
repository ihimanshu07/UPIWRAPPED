'use client';

import { CardFrame, CardLabel, Reveal } from '../CardFrame';
import { Bar } from '../Bar';
import { Amount } from '../Amount';
import type { WrappedData } from '@/lib/analytics';

export function CategoriesCard({ data }: { data: WrappedData }) {
  const top = data.topCategories;
  const max = top[0]?.total ?? 1;

  return (
    <CardFrame>
      <CardLabel>Where it went</CardLabel>

      <Reveal>
        <div className="space-y-6">
          {top.map((c, i) => (
            <div key={c.category} className="space-y-2.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="flex items-baseline gap-2.5">
                  <span className="text-label tabular-nums text-muted/80">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span
                    className={`text-[21px] tracking-[-0.02em] ${
                      i === 0 ? 'text-paper' : 'text-muted'
                    }`}
                  >
                    {c.category}
                  </span>
                </span>
                <span
                  className={`text-[21px] tracking-[-0.02em] ${
                    i === 0 ? 'text-accent' : 'text-muted'
                  }`}
                >
                  {Math.round(c.percent)}%
                </span>
              </div>
              <Bar fraction={c.total / max} rank={i} highlighted={i === 0} />
              <p className="t-label">
                <Amount value={c.total} /> · {c.count} payments
              </p>
            </div>
          ))}
        </div>
      </Reveal>
    </CardFrame>
  );
}
