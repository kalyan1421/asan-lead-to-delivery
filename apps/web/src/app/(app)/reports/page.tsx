'use client';

import { useEffect, useState } from 'react';
import { apiClient, apiDownload } from '@/lib/api-client';
import type { LeadsReport } from '@/lib/types';

export default function ReportsPage() {
  const [report, setReport] = useState<LeadsReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient<LeadsReport>('/reports/leads')
      .then(setReport)
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load report'));
  }, []);

  if (error) return <div className="px-8 py-8 text-brick">{error}</div>;
  if (!report) return <div className="px-8 py-8 text-ink-faint">Loading…</div>;

  const maxSeries = Math.max(1, ...report.series.map((s) => Math.max(s.newLeads, s.conversions)));

  return (
    <div className="px-8 py-8">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Reports</h1>
          <p className="mt-1 text-sm text-ink-soft">Lead funnel and 8-week trend.</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => apiDownload('/reports/leads/export.xlsx', 'asan-leads-report.xlsx')}
            className="rounded-lg border border-line px-3 py-2 text-sm font-medium text-ink-soft transition-colors hover:bg-surface-sunken"
          >
            Export Excel
          </button>
          <button
            onClick={() => apiDownload('/reports/leads/export.pdf', 'asan-leads-report.pdf')}
            className="rounded-lg border border-line px-3 py-2 text-sm font-medium text-ink-soft transition-colors hover:bg-surface-sunken"
          >
            Export PDF
          </button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label="Total leads" value={report.total} />
        <Stat label="Converted" value={report.converted} />
        <Stat label="Conversion rate" value={`${report.conversionRate}%`} />
        <Stat label="Follow-ups (7d)" value={report.followupsLast7} />
      </div>

      <div className="mt-8 rounded-xl border border-line bg-surface p-5">
        <h2 className="mb-4 text-sm font-semibold text-ink">
          New leads vs conversions (8 weeks)
        </h2>
        <div className="flex items-end gap-3" style={{ height: 160 }}>
          {report.series.map((s) => (
            <div key={s.weekStart} className="flex flex-1 flex-col items-center gap-1">
              <div className="flex w-full items-end justify-center gap-1" style={{ height: 120 }}>
                <div
                  className="w-3 rounded-t bg-rust"
                  style={{ height: `${(s.newLeads / maxSeries) * 100}%` }}
                  title={`${s.newLeads} new`}
                />
                <div
                  className="w-3 rounded-t bg-moss"
                  style={{ height: `${(s.conversions / maxSeries) * 100}%` }}
                  title={`${s.conversions} converted`}
                />
              </div>
              <span className="font-mono text-[10px] text-ink-faint">{s.weekStart.slice(5)}</span>
            </div>
          ))}
        </div>
        <div className="mt-3 flex gap-4 text-xs text-ink-soft">
          <span className="flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded bg-rust" /> New leads
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded bg-moss" /> Conversions
          </span>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
        <Breakdown title="By track" data={report.byTrack} />
        <Breakdown title="By source" data={report.bySource} />
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-5">
      <p className="text-sm text-ink-soft">{label}</p>
      <p className="mt-2 font-display text-2xl font-semibold text-ink">{value}</p>
    </div>
  );
}

function Breakdown({ title, data }: { title: string; data: Record<string, number> }) {
  const entries = Object.entries(data).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((sum, [, n]) => sum + n, 0) || 1;
  return (
    <div className="rounded-xl border border-line bg-surface p-5">
      <h2 className="mb-3 text-sm font-semibold text-ink">{title}</h2>
      {entries.length === 0 ? (
        <p className="text-sm text-ink-faint">No data.</p>
      ) : (
        <ul className="space-y-2">
          {entries.map(([k, n]) => (
            <li key={k}>
              <div className="flex justify-between text-sm">
                <span className="text-ink-soft">{k.replace('_', ' ')}</span>
                <span className="font-mono font-medium text-ink">{n}</span>
              </div>
              <div className="mt-1 h-1.5 rounded bg-surface-sunken">
                <div
                  className="h-1.5 rounded bg-rust"
                  style={{ width: `${(n / total) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
