'use client';

import { useState } from 'react';
import { ymd } from '@/lib/dates';

export interface DateRange {
  from?: string; // YYYY-MM-DD
  to?: string; // YYYY-MM-DD
}

const PRESETS = ['all', 'today', '7d', '30d', 'month', 'year', 'custom'] as const;
type Preset = (typeof PRESETS)[number];

const LABELS: Record<Preset, string> = {
  all: 'All time',
  today: 'Today',
  '7d': 'Last 7 days',
  '30d': 'Last 30 days',
  month: 'This month',
  year: 'This year',
  custom: 'Custom range',
};

/** Presets are computed on interaction (never during SSR) to avoid hydration drift. */
function rangeFor(p: Preset): DateRange {
  const now = new Date();
  const today = ymd(now);
  const daysAgo = (n: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() - n);
    return ymd(d);
  };
  switch (p) {
    case 'today':
      return { from: today, to: today };
    case '7d':
      return { from: daysAgo(6), to: today };
    case '30d':
      return { from: daysAgo(29), to: today };
    case 'month':
      return { from: ymd(new Date(now.getFullYear(), now.getMonth(), 1)), to: today };
    case 'year':
      return { from: ymd(new Date(now.getFullYear(), 0, 1)), to: today };
    default:
      return {};
  }
}

/** True if the ISO timestamp's date falls within [from, to] (inclusive). */
export function inDateRange(iso: string | null | undefined, r: DateRange): boolean {
  if (!iso) return !r.from && !r.to;
  const day = iso.slice(0, 10); // YYYY-MM-DD
  if (r.from && day < r.from) return false;
  if (r.to && day > r.to) return false;
  return true;
}

export function DateRangeFilter({
  value,
  onChange,
  label = 'Created',
  selectClassName,
}: {
  value: DateRange;
  onChange: (r: DateRange) => void;
  /** Prefix on every option ("Created: Today"). Pass '' when a column header already names it. */
  label?: string;
  selectClassName?: string;
}) {
  const [preset, setPreset] = useState<Preset>('all');

  function select(p: Preset) {
    setPreset(p);
    if (p !== 'custom') onChange(rangeFor(p));
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        aria-label={`Filter by ${label || 'date'}`}
        className={selectClassName ?? 'input !w-auto !py-1.5 text-xs'}
        value={preset}
        onChange={(e) => select(e.target.value as Preset)}
      >
        {PRESETS.map((p) => (
          <option key={p} value={p}>
            {label ? `${label}: ` : ''}
            {LABELS[p]}
          </option>
        ))}
      </select>
      {preset === 'custom' && (
        <>
          <input
            type="date"
            className="input !w-auto !py-1.5 text-xs"
            value={value.from ?? ''}
            max={value.to || undefined}
            onChange={(e) => onChange({ ...value, from: e.target.value || undefined })}
          />
          <span className="text-xs text-ink-faint">to</span>
          <input
            type="date"
            className="input !w-auto !py-1.5 text-xs"
            value={value.to ?? ''}
            min={value.from || undefined}
            onChange={(e) => onChange({ ...value, to: e.target.value || undefined })}
          />
        </>
      )}
    </div>
  );
}
