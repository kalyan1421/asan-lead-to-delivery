'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiClient } from '@/lib/api-client';
import type { LeadStats, ReminderItem } from '@/lib/types';

function fmt(d?: string | null): string {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

export default function DashboardPage() {
  const [stats, setStats] = useState<LeadStats | null>(null);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      apiClient<LeadStats>('/leads/stats'),
      apiClient<ReminderItem[]>('/reminders/mine'),
    ])
      .then(([s, r]) => {
        setStats(s);
        setReminders(r);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load dashboard'));
  }, []);

  const cards = [
    { label: 'Due today', value: stats?.dueToday, href: '/leads?due=today', tone: 'text-teal' },
    { label: 'Overdue', value: stats?.overdue, href: '/leads?due=overdue', tone: 'text-brick' },
    { label: 'New this week', value: stats?.newThisWeek, href: '/leads', tone: 'text-ink' },
    { label: 'Converted (30d)', value: stats?.converted30d, href: '/leads?status=CONVERTED', tone: 'text-moss' },
  ];

  return (
    <div className="px-8 py-8">
      <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Dashboard</h1>
      <p className="mt-1 text-sm text-ink-soft">Your pipeline at a glance.</p>

      {error && <p className="mt-4 text-sm text-brick">{error}</p>}

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Link
            key={c.label}
            href={c.href}
            className="rounded-xl border border-line bg-surface p-5 transition-colors hover:border-rust/40"
          >
            <p className="text-sm text-ink-soft">{c.label}</p>
            <p className={`mt-2 font-display text-3xl font-semibold ${c.tone}`}>
              {c.value ?? '—'}
            </p>
          </Link>
        ))}
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface p-5">
          <h2 className="mb-3 text-sm font-semibold text-ink">
            My reminders ({reminders.length})
          </h2>
          {reminders.length === 0 ? (
            <p className="text-sm text-ink-faint">Nothing due. 🎉</p>
          ) : (
            <ul className="space-y-2">
              {reminders.slice(0, 8).map((r) => (
                <li
                  key={r.id}
                  className="flex items-center justify-between rounded-lg border border-line px-3 py-2"
                >
                  <Link
                    href={r.lead ? `/leads/${r.lead.id}` : '/leads'}
                    className="text-sm font-medium text-ink hover:text-rust"
                  >
                    {r.lead?.name ?? 'Reminder'}
                  </Link>
                  <span className="font-mono text-xs text-ink-faint">Due {fmt(r.dueDate)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-line bg-surface p-5">
          <h2 className="mb-3 text-sm font-semibold text-ink">By status</h2>
          {stats ? (
            <ul className="space-y-2">
              {Object.entries(stats.byStatus).map(([status, count]) => (
                <li key={status} className="flex items-center justify-between text-sm">
                  <span className="text-ink-soft">{status.replace('_', ' ')}</span>
                  <span className="font-mono font-medium text-ink">{count}</span>
                </li>
              ))}
              {Object.keys(stats.byStatus).length === 0 && (
                <p className="text-sm text-ink-faint">No leads yet.</p>
              )}
            </ul>
          ) : (
            <p className="text-sm text-ink-faint">Loading…</p>
          )}
        </div>
      </div>
    </div>
  );
}
