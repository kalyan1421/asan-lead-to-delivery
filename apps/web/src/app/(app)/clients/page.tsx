'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { Skeleton } from '@/components/skeleton';
import { PageHeader } from '@/components/page-header';
import { EmptyState } from '@/components/empty-state';
import { inr, TRACK_OPTIONS, type Client, type LeadTrack } from '@/lib/types';
import { DateRangeFilter, inDateRange, type DateRange } from '@/components/date-range-filter';

function totalValue(client: Client): number {
  return (client.deals ?? []).reduce((sum, d) => sum + Number(d.sowAmount ?? 0), 0);
}

export default function ClientsPage() {
  const router = useRouter();
  const [clients, setClients] = useState<Client[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [track, setTrack] = useState<LeadTrack | 'ALL'>('ALL');
  const [created, setCreated] = useState<DateRange>({});

  useEffect(() => {
    apiClient<Client[]>('/clients')
      .then(setClients)
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load clients'))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      // A both-tracks lead belongs under either single-track filter.
      if (track !== 'ALL' && c.lead?.track !== track && c.lead?.track !== 'BOTH') return false;
      if (!inDateRange(c.createdAt, created)) return false;
      if (q) {
        const hay = `${c.companyName} ${c.pocName ?? ''} ${c.industry ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [clients, search, track, created]);

  const filtersActive = track !== 'ALL' || !!created.from || !!created.to || !!search.trim();

  return (
    <div className="px-8 py-8">
      <PageHeader
        title="Clients"
        subtitle={`${filtered.length}${filtersActive ? ` of ${clients.length}` : ''} clients`}
      />

      {error && <p className="mb-4 text-sm text-brick">{error}</p>}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search company / contact / industry"
          className="input w-64 !py-1.5"
        />
        <select
          className="input !w-auto !py-1.5 text-xs"
          value={track}
          onChange={(e) => setTrack(e.target.value as LeadTrack | 'ALL')}
        >
          <option value="ALL">All tracks</option>
          {TRACK_OPTIONS.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
        <DateRangeFilter value={created} onChange={setCreated} />
        {filtersActive && (
          <button
            onClick={() => {
              setSearch('');
              setTrack('ALL');
              setCreated({});
            }}
            className="text-xs font-medium text-rust hover:underline"
          >
            Clear
          </button>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-sunken text-left text-xs uppercase tracking-wide text-ink-soft">
              <tr>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3">Industry</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Deals</th>
                <th className="px-4 py-3">Total value</th>
                <th className="px-4 py-3">From lead</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="border-t border-line">
                    {Array.from({ length: 6 }).map((__, j) => (
                      <td key={j} className="px-4 py-3">
                        <Skeleton className="h-4 w-full" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-0">
                    {clients.length === 0 ? (
                      <EmptyState
                        message="No clients yet."
                        hint="Convert a positive lead to create your first client and open a deal."
                        action={
                          <Link
                            href="/leads?status=POSITIVE"
                            className="rounded-lg border border-line px-3 py-2 text-sm font-medium text-ink-soft transition-colors hover:bg-surface-sunken"
                          >
                            View positive leads →
                          </Link>
                        }
                      />
                    ) : (
                      <EmptyState message="No clients match these filters." />
                    )}
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => router.push(`/clients/${c.id}`)}
                    className="cursor-pointer border-t border-line transition-colors hover:bg-surface-sunken/60"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rust-light font-display text-xs font-semibold text-rust-dark">
                          {c.companyName.slice(0, 2).toUpperCase()}
                        </span>
                        {/* Focusable anchor for keyboard/SR users; the row's
                            onClick still covers mouse clicks across all cells. */}
                        <Link
                          href={`/clients/${c.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="whitespace-nowrap font-medium text-ink hover:text-rust"
                        >
                          {c.companyName}
                        </Link>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-ink-soft">{c.industry ?? '—'}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-ink-soft">{c.pocName ?? '—'}</td>
                    <td className="px-4 py-3 text-ink-soft">{c._count?.deals ?? 0}</td>
                    <td className="px-4 py-3 whitespace-nowrap font-mono text-ink-soft">
                      {totalValue(c) > 0 ? inr(totalValue(c)) : '—'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-ink-faint">
                      {c.lead ? (
                        <Link
                          href={`/leads/${c.lead.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="text-rust hover:underline"
                        >
                          {c.lead.name}
                        </Link>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
