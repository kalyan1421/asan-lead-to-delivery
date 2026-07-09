'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { apiClient } from '@/lib/api-client';
import { SkeletonCardGrid } from '@/components/skeleton';
import { DELIVERY_STATUSES, DM_SERVICES, type DmEngagement, type TechProject } from '@/lib/types';

export default function DeliveryPage() {
  const [tech, setTech] = useState<TechProject[]>([]);
  const [dm, setDm] = useState<DmEngagement[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  useEffect(() => {
    // Fetch each independently — a role may only see one kind of delivery.
    Promise.allSettled([
      apiClient<TechProject[]>('/tech-projects'),
      apiClient<DmEngagement[]>('/dm-engagements'),
    ]).then(([t, d]) => {
      if (t.status === 'fulfilled') setTech(t.value);
      if (d.status === 'fulfilled') setDm(d.value);
      setLoading(false);
    });
  }, []);

  const filteredTech = useMemo(
    () => (statusFilter === 'ALL' ? tech : tech.filter((tp) => tp.status === statusFilter)),
    [tech, statusFilter],
  );
  const filteredDm = useMemo(
    () => (statusFilter === 'ALL' ? dm : dm.filter((e) => e.status === statusFilter)),
    [dm, statusFilter],
  );

  return (
    <div className="px-8 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Delivery</h1>
          <p className="mt-1 text-sm text-ink-soft">Active tech projects and DM engagements.</p>
        </div>
        <select
          className="input !w-auto !py-1.5 text-xs"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="ALL">All statuses</option>
          {DELIVERY_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace('_', ' ')}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="mt-6">
          <SkeletonCardGrid />
        </div>
      ) : (
        <div className="mt-6 space-y-8">
          <section>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-faint">
              Tech projects ({filteredTech.length})
            </h2>
            {filteredTech.length === 0 ? (
              <p className="text-sm text-ink-faint">None.</p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filteredTech.map((tp) => {
                  const done = (tp.milestones ?? []).filter((m) => m.done).length;
                  const total = (tp.milestones ?? []).length;
                  return (
                    <Link
                      key={tp.id}
                      href={tp.deal?.client?.id ? `/clients/${tp.deal.client.id}` : '/delivery'}
                      className="rounded-xl border border-line bg-surface p-4 transition-colors hover:border-rust/40"
                    >
                      <p className="font-medium text-ink">{tp.deal?.title ?? 'Deal'}</p>
                      <p className="mt-0.5 text-xs text-ink-soft">
                        {tp.deal?.client?.companyName ?? '—'}
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <span className="rounded bg-surface-sunken px-1.5 py-0.5 text-xs text-ink-soft">
                          {tp.status.replace('_', ' ')}
                        </span>
                        <span className="text-xs text-ink-faint">
                          {done}/{total} milestones
                        </span>
                      </div>
                      {tp.stack.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {tp.stack.slice(0, 4).map((s) => (
                            <span key={s} className="rounded bg-surface-sunken px-1.5 py-0.5 font-mono text-[10px] text-ink-soft">
                              {s}
                            </span>
                          ))}
                        </div>
                      )}
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          <section>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-faint">
              DM engagements ({filteredDm.length})
            </h2>
            {filteredDm.length === 0 ? (
              <p className="text-sm text-ink-faint">None.</p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filteredDm.map((e) => {
                  const active = DM_SERVICES.filter((s) => e.services?.[s.key]);
                  return (
                    <div key={e.id} className="rounded-xl border border-line bg-surface p-4">
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="font-medium text-ink">{e.deal?.title ?? 'Deal'}</p>
                          <p className="mt-0.5 text-xs text-ink-soft">
                            {e.deal?.client?.companyName ?? '—'}
                          </p>
                        </div>
                        <Link
                          href={`/calendar?engagementId=${e.id}`}
                          className="text-xs font-medium text-rust hover:underline"
                        >
                          Calendar →
                        </Link>
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <span className="rounded bg-surface-sunken px-1.5 py-0.5 text-xs text-ink-soft">
                          {e.status.replace('_', ' ')}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {active.slice(0, 5).map((s) => (
                          <span key={s.key} className="rounded bg-rust-light/50 px-1.5 py-0.5 text-[10px] text-rust-dark">
                            {s.label}
                          </span>
                        ))}
                        {active.length === 0 && (
                          <span className="text-xs text-ink-faint">No services set</span>
                        )}
                      </div>
                      <p className="mt-2 text-xs text-ink-faint">
                        {e._count?.socialAccounts ?? 0} accounts · {e._count?.calendarEntries ?? 0} posts
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
