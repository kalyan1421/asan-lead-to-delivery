'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiClient } from '@/lib/api-client';
import { PageHeader } from '@/components/page-header';
import { Skeleton } from '@/components/skeleton';
import { EmptyState } from '@/components/empty-state';
import { useMe } from '@/lib/use-me';
import { dateInput } from '@/lib/dates';
import { STATUS_COLOR, type ActivityReport, type UserRef } from '@/lib/types';

function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function fmtDay(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  });
}

const CHANNEL_LABEL: Record<string, string> = {
  CALL: 'Call',
  MESSAGE: 'Message',
  EMAIL: 'Email',
  VISIT: 'Visit',
};

export default function ActivityPage() {
  const me = useMe();
  const seesEveryone = me?.role === 'ADMIN' || me?.role === 'LEAD_MANAGER';

  const [from, setFrom] = useState(dateInput());
  const [to, setTo] = useState(dateInput());
  const [userId, setUserId] = useState<string | 'ALL'>('ALL');
  const [people, setPeople] = useState<UserRef[]>([]);
  const [report, setReport] = useState<ActivityReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!from || !to) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ from, to });
      if (userId !== 'ALL') params.set('userId', userId);
      setReport(await apiClient<ActivityReport>(`/followups/activity?${params}`));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load activity');
    } finally {
      setLoading(false);
    }
  }, [from, to, userId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!seesEveryone) return;
    apiClient<UserRef[]>('/users')
      .then(setPeople)
      .catch(() => setPeople([]));
  }, [seesEveryone]);

  /** Sets both ends of the range — the common case is a single day. */
  function pickDay(offsetDays: number) {
    const d = dateInput(offsetDays);
    setFrom(d);
    setTo(d);
  }

  // Counts come from the server, not from `items` — the feed is capped, so
  // deriving them here would quietly understate a busy day.
  const items = report?.items ?? [];
  const summary = report?.summary;
  const perPerson = summary?.perPerson ?? [];

  const statCards = [
    { label: 'Calls logged', value: summary?.calls, tone: 'text-teal' },
    { label: 'Connected', value: summary?.connected, tone: 'text-moss' },
    { label: 'Status updates', value: summary?.statusUpdates, tone: 'text-ink' },
    { label: 'Leads touched', value: summary?.leadsTouched, tone: 'text-rust' },
  ];

  const singleDay = from === to;

  return (
    <div className="px-8 py-8">
      <PageHeader
        title="Activity"
        subtitle={
          seesEveryone
            ? 'Calls logged and status updates, day by day'
            : 'What you got done, day by day'
        }
      />

      <div className="mb-4 flex flex-wrap items-end gap-2">
        <div className="flex gap-1.5">
          {[
            { label: 'Today', offset: 0 },
            { label: 'Yesterday', offset: -1 },
          ].map((d) => {
            const active = singleDay && from === dateInput(d.offset);
            return (
              <button
                key={d.label}
                onClick={() => pickDay(d.offset)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-ink text-paper'
                    : 'bg-surface-sunken text-ink-soft hover:bg-line'
                }`}
              >
                {d.label}
              </button>
            );
          })}
          <button
            onClick={() => {
              setFrom(dateInput(-6));
              setTo(dateInput());
            }}
            className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
              from === dateInput(-6) && to === dateInput()
                ? 'bg-ink text-paper'
                : 'bg-surface-sunken text-ink-soft hover:bg-line'
            }`}
          >
            Last 7 days
          </button>
        </div>

        <label className="text-xs text-ink-soft">
          <span className="mb-1 block font-medium">From</span>
          <input
            type="date"
            className="input !w-auto !py-1.5"
            value={from}
            max={to}
            // The native picker allows clearing to ''; the API requires a date,
            // so fall back rather than firing a request that 400s.
            onChange={(e) => setFrom(e.target.value || dateInput())}
          />
        </label>
        <label className="text-xs text-ink-soft">
          <span className="mb-1 block font-medium">To</span>
          <input
            type="date"
            className="input !w-auto !py-1.5"
            value={to}
            min={from}
            onChange={(e) => setTo(e.target.value || dateInput())}
          />
        </label>

        {seesEveryone && (
          <label className="text-xs text-ink-soft">
            <span className="mb-1 block font-medium">Person</span>
            <select
              className="input !w-auto !py-1.5"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
            >
              <option value="ALL">Everyone</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {statCards.map((c) => (
          <div key={c.label} className="rounded-xl border border-line bg-surface px-4 py-3">
            <p className="text-xs text-ink-soft">{c.label}</p>
            <p className={`mt-0.5 font-display text-2xl font-semibold ${c.tone}`}>
              {loading ? '—' : c.value ?? '—'}
            </p>
          </div>
        ))}
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-brick-bg px-4 py-3 text-sm text-brick">{error}</div>
      )}

      {/* Never let a capped feed read as a complete one. */}
      {report?.truncated && (
        <div className="mb-4 rounded-lg border border-gold/40 bg-gold-bg px-4 py-3 text-sm text-ink-soft">
          Too much activity to list in full — the counts above are complete, but the feed
          below shows only the most recent entries. Narrow the range or pick a person.
        </div>
      )}

      {seesEveryone && userId === 'ALL' && perPerson.length > 1 && (
        <div className="mb-4 overflow-hidden rounded-xl border border-line bg-surface">
          <table className="w-full text-sm">
            <thead className="bg-surface-sunken text-left text-xs uppercase tracking-wide text-ink-soft">
              <tr>
                <th className="px-4 py-2.5">Person</th>
                <th className="px-4 py-2.5">Calls</th>
                <th className="px-4 py-2.5">Updates</th>
                <th className="px-4 py-2.5">Leads touched</th>
              </tr>
            </thead>
            <tbody>
              {perPerson.map((p) => (
                <tr key={p.userId} className="border-t border-line">
                  <td className="px-4 py-2.5 font-medium text-ink">{p.fullName}</td>
                  <td className="px-4 py-2.5 text-ink-soft">{p.calls}</td>
                  <td className="px-4 py-2.5 text-ink-soft">{p.updates}</td>
                  <td className="px-4 py-2.5 text-ink-soft">{p.leadsTouched}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        {loading ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-5 w-full" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            message="Nothing logged for this period."
            hint="Calls logged from the leads list and status changes show up here."
          />
        ) : (
          <ul>
            {items.map((item) => (
              <li
                key={`${item.kind}-${item.id}`}
                className="flex flex-wrap items-baseline gap-x-2 gap-y-1 border-t border-line px-4 py-3 text-sm first:border-t-0"
              >
                <span className="font-mono text-xs text-ink-faint">
                  {singleDay ? fmtTime(item.at) : `${fmtDay(item.at)} ${fmtTime(item.at)}`}
                </span>
                <span className="font-medium text-ink">{item.by?.fullName ?? 'Unknown'}</span>
                {item.kind === 'FOLLOWUP' ? (
                  <>
                    <span className="text-ink-soft">
                      logged a {(CHANNEL_LABEL[item.channel ?? ''] ?? 'touch').toLowerCase()} on
                    </span>
                    <Link
                      href={`/leads/${item.lead.id}`}
                      className="font-medium text-rust hover:underline"
                    >
                      {item.lead.name}
                    </Link>
                    {item.outcome && (
                      <span className="rounded-full bg-surface-sunken px-2 py-0.5 text-xs text-ink-soft">
                        {item.outcome}
                      </span>
                    )}
                    {item.note && (
                      <span className="w-full text-xs text-ink-soft">{item.note}</span>
                    )}
                  </>
                ) : (
                  <>
                    <span className="text-ink-soft">moved</span>
                    <Link
                      href={`/leads/${item.lead.id}`}
                      className="font-medium text-rust hover:underline"
                    >
                      {item.lead.name}
                    </Link>
                    {item.fromStatus && (
                      <span className="text-xs text-ink-faint">
                        {item.fromStatus.replace('_', ' ')} →
                      </span>
                    )}
                    {item.toStatus && (
                      <span className={`pill ${STATUS_COLOR[item.toStatus]}`}>
                        {item.toStatus.replace('_', ' ')}
                      </span>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
