'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import {
  CALENDAR_STATUS_COLOR,
  CALENDAR_STATUSES,
  type CalendarEntry,
  type CalendarStatus,
  type DmEngagement,
} from '@/lib/types';
import { DateRangeFilter, type DateRange } from '@/components/date-range-filter';
import { SkeletonCardGrid } from '@/components/skeleton';

export default function CalendarPage() {
  return (
    <Suspense fallback={<div className="px-8 py-8"><SkeletonCardGrid /></div>}>
      <CalendarBoard />
    </Suspense>
  );
}

function CalendarBoard() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const engagementFilter = params.get('engagementId') ?? '';
  const clientFilter = params.get('clientId') ?? '';

  const [entries, setEntries] = useState<CalendarEntry[]>([]);
  const [engagements, setEngagements] = useState<DmEngagement[]>([]);
  const [allEngagements, setAllEngagements] = useState<DmEngagement[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [dateRange, setDateRange] = useState<DateRange>({});

  // Unfiltered, fetched once — the client dropdown options must not shrink to
  // just the currently-selected client once a filter is applied.
  useEffect(() => {
    apiClient<DmEngagement[]>('/dm-engagements')
      .then(setAllEngagements)
      .catch(() => setAllEngagements([]));
  }, []);

  const clientOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const e of allEngagements) {
      const c = e.deal?.client;
      if (c?.id && c.companyName && !seen.has(c.id)) seen.set(c.id, c.companyName);
    }
    return Array.from(seen, ([id, companyName]) => ({ id, companyName }));
  }, [allEngagements]);

  function setClientFilter(clientId: string) {
    const sp = new URLSearchParams(params.toString());
    if (clientId) sp.set('clientId', clientId);
    else sp.delete('clientId');
    sp.delete('engagementId'); // switching client invalidates any single-engagement filter
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const load = useCallback(async () => {
    try {
      const p = new URLSearchParams();
      if (engagementFilter) p.set('engagementId', engagementFilter);
      if (clientFilter) p.set('clientId', clientFilter);
      if (dateRange.from) p.set('from', dateRange.from);
      if (dateRange.to) p.set('to', dateRange.to);
      const qs = p.toString();
      const [e, eng] = await Promise.all([
        apiClient<CalendarEntry[]>(`/calendar${qs ? `?${qs}` : ''}`),
        apiClient<DmEngagement[]>(clientFilter ? `/dm-engagements?clientId=${clientFilter}` : '/dm-engagements'),
      ]);
      setEntries(e);
      setEngagements(eng);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load calendar');
    }
  }, [engagementFilter, clientFilter, dateRange]);

  useEffect(() => {
    void load();
  }, [load]);

  async function moveStatus(id: string, status: CalendarStatus) {
    setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, status } : e)));
    await apiClient(`/calendar/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }

  return (
    <div className="px-8 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">
            Content Calendar
          </h1>
          <p className="text-sm text-ink-soft">{entries.length} posts</p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="rounded-lg bg-rust px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-rust-dark"
        >
          + New post
        </button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select
          className="input !w-auto !py-1.5 text-xs"
          value={clientFilter}
          onChange={(e) => setClientFilter(e.target.value)}
        >
          <option value="">All clients</option>
          {clientOptions.map((c) => (
            <option key={c.id} value={c.id}>
              {c.companyName}
            </option>
          ))}
        </select>
        <DateRangeFilter value={dateRange} onChange={setDateRange} label="Date" />
        {(dateRange.from || dateRange.to || clientFilter) && (
          <button
            onClick={() => {
              setDateRange({});
              setClientFilter('');
            }}
            className="text-xs font-medium text-rust hover:underline"
          >
            Clear
          </button>
        )}
      </div>

      {error && <p className="mb-4 text-sm text-brick">{error}</p>}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        {CALENDAR_STATUSES.map((status) => {
          const items = entries.filter((e) => e.status === status);
          return (
            <div key={status}>
              <div className="mb-2 flex items-center justify-between">
                <span className={`pill ${CALENDAR_STATUS_COLOR[status]}`}>{status}</span>
                <span className="font-mono text-xs text-ink-faint">{items.length}</span>
              </div>
              <div className="space-y-2">
                {items.map((e) => (
                  <div key={e.id} className="rounded-lg border border-line bg-surface p-3">
                    <p className="text-sm font-medium text-ink">{e.platform}</p>
                    <p className="mt-0.5 text-xs text-ink-soft">
                      {new Date(e.date).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                      })}
                      {e.postType ? ` · ${e.postType}` : ''}
                    </p>
                    {e.engagement?.deal?.client?.companyName && (
                      <p className="mt-0.5 text-xs text-ink-faint">
                        {e.engagement.deal.client.companyName}
                      </p>
                    )}
                    {e.creativeUrl && (
                      <a
                        href={e.creativeUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-block text-xs text-rust hover:underline"
                      >
                        Creative ↗
                      </a>
                    )}
                    <select
                      value={e.status}
                      onChange={(ev) => moveStatus(e.id, ev.target.value as CalendarStatus)}
                      className="input mt-2 !py-1 text-xs"
                    >
                      {CALENDAR_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
                {items.length === 0 && (
                  <p className="rounded-lg border border-dashed border-line p-3 text-center text-xs text-ink-faint">
                    Empty
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {modalOpen && (
        <NewPostModal
          engagements={engagements}
          defaultEngagementId={engagementFilter}
          onClose={() => setModalOpen(false)}
          onCreated={() => {
            setModalOpen(false);
            void load();
          }}
        />
      )}
    </div>
  );
}

function NewPostModal({
  engagements,
  defaultEngagementId,
  onClose,
  onCreated,
}: {
  engagements: DmEngagement[];
  defaultEngagementId: string;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [form, setForm] = useState({
    engagementId: defaultEngagementId || engagements[0]?.id || '',
    date: '',
    platform: '',
    postType: '',
    creativeUrl: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (f: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((s) => ({ ...s, [f]: e.target.value }));

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const payload: Record<string, string> = {
        engagementId: form.engagementId,
        date: form.date,
        platform: form.platform,
      };
      if (form.postType.trim()) payload.postType = form.postType.trim();
      if (form.creativeUrl.trim()) payload.creativeUrl = form.creativeUrl.trim();
      await apiClient('/calendar', { method: 'POST', body: JSON.stringify(payload) });
      onCreated();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create post');
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 px-4">
      <div className="w-full max-w-md rounded-xl bg-surface p-6 shadow-xl">
        <h2 className="mb-4 font-display text-lg font-semibold text-ink">New content post</h2>
        <div className="space-y-3">
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink">Engagement</span>
            <select className="input" value={form.engagementId} onChange={set('engagementId')}>
              {engagements.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.deal?.client?.companyName ?? e.deal?.title ?? e.id.slice(0, 8)}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink">Date</span>
            <input type="date" className="input" value={form.date} onChange={set('date')} />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink">Platform</span>
            <input className="input" value={form.platform} onChange={set('platform')} placeholder="Instagram" />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink">Post type</span>
            <input className="input" value={form.postType} onChange={set('postType')} placeholder="Reel / Carousel" />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink">Creative URL</span>
            <input className="input" value={form.creativeUrl} onChange={set('creativeUrl')} />
          </label>
        </div>
        {error && <p className="mt-3 text-sm text-brick">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button onClick={onClose} className="rounded-lg px-3 py-2 text-sm text-ink-soft hover:bg-surface-sunken">
            Cancel
          </button>
          <button
            disabled={saving || !form.engagementId || !form.date || !form.platform.trim()}
            onClick={save}
            className="rounded-lg bg-rust px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-rust-dark disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Create'}
          </button>
        </div>
      </div>
    </div>
  );
}
