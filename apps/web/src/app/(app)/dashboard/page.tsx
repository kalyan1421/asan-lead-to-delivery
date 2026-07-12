'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiClient } from '@/lib/api-client';
import { Skeleton, SkeletonStatCards } from '@/components/skeleton';
import { PageHeader } from '@/components/page-header';
import type { DmEngagement, LeadStats, ReminderItem, TechProject } from '@/lib/types';

const TERMINAL_STATUSES = new Set(['delivered']);

function fmt(d?: string | null): string {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

export default function DashboardPage() {
  const [stats, setStats] = useState<LeadStats | null>(null);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [activeTech, setActiveTech] = useState<TechProject[]>([]);
  const [activeDm, setActiveDm] = useState<DmEngagement[]>([]);
  // Delivery loads on its own track (below), so the Active-projects panel must
  // wait for *this* flag — not `stats` — before it can claim "nothing active".
  const [deliveryLoaded, setDeliveryLoaded] = useState(false);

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

    // Fetch each independently — a role may only see one kind of delivery.
    Promise.allSettled([
      apiClient<TechProject[]>('/tech-projects'),
      apiClient<DmEngagement[]>('/dm-engagements'),
    ]).then(([t, d]) => {
      if (t.status === 'fulfilled') setActiveTech(t.value.filter((p) => !TERMINAL_STATUSES.has(p.status)));
      if (d.status === 'fulfilled') setActiveDm(d.value.filter((e) => !TERMINAL_STATUSES.has(e.status)));
      setDeliveryLoaded(true);
    });
  }, []);

  const activeProjects = [
    ...activeTech.map((p) => ({
      id: p.id,
      title: p.deal?.title ?? 'Deal',
      client: p.deal?.client?.companyName ?? '—',
      status: p.status,
      clientId: p.deal?.client?.id,
    })),
    ...activeDm.map((e) => ({
      id: e.id,
      title: e.deal?.title ?? 'Deal',
      client: e.deal?.client?.companyName ?? '—',
      status: e.status,
      clientId: e.deal?.client?.id,
    })),
  ].slice(0, 5);

  const cards = [
    { label: 'Due today', value: stats?.dueToday, href: '/leads?due=today', tone: 'text-teal' },
    { label: 'Overdue', value: stats?.overdue, href: '/leads?due=overdue', tone: 'text-brick' },
    { label: 'New this week', value: stats?.newThisWeek, href: '/leads', tone: 'text-ink' },
    { label: 'Converted (30d)', value: stats?.converted30d, href: '/leads?status=CONVERTED', tone: 'text-moss' },
  ];

  return (
    <div className="px-8 py-8">
      <PageHeader title="Dashboard" subtitle="Your pipeline at a glance." />

      {error && <p className="mb-4 text-sm text-brick">{error}</p>}

      <div>
        {stats ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
        ) : (
          <SkeletonStatCards />
        )}
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface p-5">
          <h2 className="mb-3 text-sm font-semibold text-ink">
            My reminders {stats ? `(${reminders.length})` : ''}
          </h2>
          {!stats ? (
            <div className="space-y-2">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          ) : reminders.length === 0 ? (
            <p className="text-sm text-ink-faint">Nothing due right now.</p>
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
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">
              Active projects {deliveryLoaded ? `(${activeTech.length + activeDm.length})` : ''}
            </h2>
            <Link href="/delivery" className="text-xs font-medium text-rust hover:underline">
              View all →
            </Link>
          </div>
          {!deliveryLoaded ? (
            <div className="space-y-2">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          ) : activeProjects.length === 0 ? (
            <p className="text-sm text-ink-faint">Nothing active right now.</p>
          ) : (
            <ul className="space-y-2">
              {activeProjects.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between rounded-lg border border-line px-3 py-2"
                >
                  <Link
                    href={p.clientId ? `/clients/${p.clientId}` : '/delivery'}
                    className="text-sm font-medium text-ink hover:text-rust"
                  >
                    {p.title} · {p.client}
                  </Link>
                  <span className="rounded bg-surface-sunken px-1.5 py-0.5 text-xs text-ink-soft">
                    {p.status.replace('_', ' ')}
                  </span>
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
            <div className="space-y-2">
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-5 w-2/3" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
