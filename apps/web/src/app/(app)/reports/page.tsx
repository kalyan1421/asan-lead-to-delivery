'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiClient, apiDownload } from '@/lib/api-client';
import { DateRangeFilter, type DateRange } from '@/components/date-range-filter';
import { LeadHeatmap } from '@/components/lead-heatmap';
import { PageHeader } from '@/components/page-header';
import { Skeleton, SkeletonDetailPage } from '@/components/skeleton';
import { STATUS_COLOR, type HeatmapDay, type LeadsFunnel, type LeadsReport } from '@/lib/types';

export default function ReportsPage() {
  const [report, setReport] = useState<LeadsReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState<DateRange>({});
  const [heatmap, setHeatmap] = useState<HeatmapDay[]>([]);
  const [funnel, setFunnel] = useState<LeadsFunnel | null>(null);

  useEffect(() => {
    apiClient<LeadsReport>('/reports/leads')
      .then(setReport)
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load report'));
  }, []);

  const loadRangeScoped = useCallback(() => {
    const params = new URLSearchParams();
    if (range.from) params.set('from', range.from);
    if (range.to) params.set('to', range.to);
    const qs = params.toString();
    Promise.all([
      apiClient<HeatmapDay[]>(`/reports/leads/heatmap${qs ? `?${qs}` : ''}`),
      apiClient<LeadsFunnel>(`/reports/leads/funnel${qs ? `?${qs}` : ''}`),
    ])
      .then(([h, f]) => {
        setHeatmap(h);
        setFunnel(f);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load pipeline health'));
  }, [range]);

  useEffect(() => {
    loadRangeScoped();
  }, [loadRangeScoped]);

  if (error) return <div className="px-8 py-8 text-brick">{error}</div>;
  if (!report) return <SkeletonDetailPage />;

  const maxSeries = Math.max(1, ...report.series.map((s) => Math.max(s.newLeads, s.conversions)));
  const maxFunnelCount = funnel ? Math.max(1, ...funnel.stages.map((s) => s.count)) : 1;

  return (
    <div className="px-8 py-8">
      <PageHeader
        title="Reports"
        subtitle="Lead funnel and 8-week trend."
        actions={
          <>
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
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label="Total leads" value={report.total} />
        <Stat label="Converted" value={report.converted} />
        <Stat label="Conversion rate" value={`${report.conversionRate}%`} />
        <Stat label="Follow-ups (7d)" value={report.followupsLast7} />
      </div>

      <div className="mt-8 rounded-xl border border-line bg-surface p-5">
        <h2 className="mb-4 text-sm font-semibold text-ink">
          New leads vs conversions (8 weeks)
        </h2>
        <div className="flex items-end gap-3" style={{ height: 160 }} role="img"
          aria-label={`New leads versus conversions over ${report.series.length} weeks: ${report.series
            .map((s) => `week of ${s.weekStart}, ${s.newLeads} new, ${s.conversions} converted`)
            .join('; ')}.`}
        >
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

      <div className="mt-10 flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold tracking-tight text-ink">
            Pipeline health — selected range
          </h2>
          <p className="mt-1 text-sm text-ink-soft">
            Leads added and stage-to-stage conversion for the range below (does not affect the stats above).
          </p>
        </div>
        <DateRangeFilter value={range} onChange={setRange} label="Range" />
      </div>

      <div className="mt-4 rounded-xl border border-line bg-surface p-5">
        <h3 className="mb-3 text-sm font-semibold text-ink">Leads added per day</h3>
        <LeadHeatmap data={heatmap} />
      </div>

      <div className="mt-6 rounded-xl border border-line bg-surface p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-ink">Conversion funnel</h3>
          {funnel && (
            <span className="text-xs text-ink-faint">{funnel.lostCount} lost in range</span>
          )}
        </div>
        {funnel ? (
          <div className="space-y-2">
            {funnel.stages.map((s, i) => (
              <div key={s.stage} className="flex items-center gap-3">
                <span className="w-24 shrink-0 text-xs text-ink-soft">
                  {i > 0 && `${s.conversionFromPrev}% →`}
                </span>
                <div className="flex-1">
                  <div
                    className={`flex h-8 items-center rounded px-3 text-xs font-medium ${STATUS_COLOR[s.stage]}`}
                    style={{ width: `${Math.max(8, (s.count / maxFunnelCount) * 100)}%` }}
                  >
                    {s.stage.replace('_', ' ')} · {s.count}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-5/6" />
            <Skeleton className="h-8 w-2/3" />
          </div>
        )}
      </div>

      <div className="mt-6 rounded-xl border border-line bg-surface p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-ink">Pipeline board</h3>
          <Link href="/leads/board" className="text-xs font-medium text-rust hover:underline">
            Open full board →
          </Link>
        </div>
        <div className="flex flex-wrap gap-3">
          {Object.entries(report.byStatus).map(([status, count]) => (
            <span
              key={status}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${STATUS_COLOR[status as keyof typeof STATUS_COLOR] ?? 'bg-surface-sunken text-ink-soft'}`}
            >
              {status.replace('_', ' ')} · {count}
            </span>
          ))}
        </div>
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
