'use client';

import { motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { Button } from '../ui/Button';
import { useAppStore } from '@/lib/store';
import { guessMapping, parseWithMapping, type ColumnMapping } from '@/lib/parsers';
import { motion as tokens } from '@/lib/design-tokens';

const NONE = '__none__';

/**
 * The fallback when no adapter recognises the file. Four dropdowns, pre-filled
 * with our best guess, plus a live preview of the first row as it will be read.
 */
export function ColumnMapper() {
  const load = useAppStore((s) => s.pendingCsv);
  const source = useAppStore((s) => s.source);
  const setTransactions = useAppStore((s) => s.setTransactions);
  const setError = useAppStore((s) => s.setError);
  const reset = useAppStore((s) => s.reset);

  const guess = useMemo(
    () => (load ? guessMapping(load.headers, load.rows) : {}),
    [load],
  );

  const [date, setDate] = useState(guess.date ?? '');
  const [description, setDescription] = useState(guess.description ?? '');
  const [amount, setAmount] = useState(guess.amount ?? '');
  const [moneyIn, setMoneyIn] = useState(NONE);

  if (!load) return null;

  const mapping: ColumnMapping = {
    date,
    description,
    amount,
    moneyIn: moneyIn === NONE ? null : moneyIn,
  };

  const complete = Boolean(date && description && amount);

  // Preview uses the real parser, so what you see is exactly what you get.
  const preview = complete
    ? parseWithMapping(load.rows.slice(0, 60), mapping).transactions[0] ?? null
    : null;

  const apply = () => {
    const result = parseWithMapping(load.rows, mapping);
    if (!result.transactions.length) {
      setError(
        'Those columns gave us nothing readable. Check the date column and try again.',
      );
      return;
    }
    setTransactions(result.transactions, source ?? 'csv', result.skipped);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: tokens.slideY }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: tokens.cardIn, ease: tokens.ease }}
      className="flex h-full flex-col gap-6 overflow-y-auto px-gutter pb-10 pt-12"
    >
      <div className="space-y-3">
        <p className="t-label flex items-center gap-2">
          <span className="inline-block h-[5px] w-[5px] rounded-full bg-accent" />
          Which column is which?
        </p>
        <p className="t-body text-[13px]">
          We couldn&apos;t recognise this statement&apos;s layout. Point us at the
          right columns once and we&apos;ll read the rest.
        </p>
      </div>

      <div className="space-y-4">
        <Select label="Date" value={date} onChange={setDate} options={load.headers} />
        <Select
          label="Description"
          value={description}
          onChange={setDescription}
          options={load.headers}
        />
        <Select
          label="Amount"
          value={amount}
          onChange={setAmount}
          options={load.headers}
        />
        <Select
          label="Money in (optional)"
          value={moneyIn}
          onChange={setMoneyIn}
          options={load.headers}
          allowNone
        />
      </div>

      <div className="surface-card p-4">
        <p className="t-label mb-3">First row, as we read it</p>
        {preview ? (
          <dl className="space-y-2 text-[13px]">
            <Row k="Date" v={preview.date.toLocaleDateString('en-IN')} />
            <Row k="Merchant" v={preview.merchant} />
            <Row k="Amount" v={`₹${preview.amount}`} />
            <Row k="Direction" v={preview.type} />
          </dl>
        ) : (
          <p className="t-body text-[13px]">
            {complete ? 'No readable row yet — try a different date column.' : 'Pick the three required columns.'}
          </p>
        )}
      </div>

      <div className="mt-auto space-y-3 pt-2">
        <Button onClick={apply} disabled={!complete || !preview}>
          Use these columns
        </Button>
        <Button variant="ghost" onClick={reset}>
          Choose another file
        </Button>
      </div>
    </motion.div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="t-label">{k}</dt>
      <dd className="text-paper">{v}</dd>
    </div>
  );
}

interface SelectProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
  allowNone?: boolean;
}

function Select({ label, value, onChange, options, allowNone }: SelectProps) {
  const id = `map-${label.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="t-label block">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-12 w-full rounded-chip border hairline bg-surface px-3.5 text-body text-paper"
      >
        {allowNone ? <option value={NONE}>None</option> : <option value="">Select…</option>}
        {options.map((h) => (
          <option key={h} value={h}>
            {h || '(unnamed column)'}
          </option>
        ))}
      </select>
    </div>
  );
}
