'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import type { Client } from '@/lib/types';

function inr(v?: string | number | null): string {
  if (v == null) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(v));
}

function totalValue(client: Client): number {
  return (client.deals ?? []).reduce((sum, d) => sum + Number(d.sowAmount ?? 0), 0);
}

export default function ClientsPage() {
  const router = useRouter();
  const [clients, setClients] = useState<Client[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient<Client[]>('/clients')
      .then(setClients)
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load clients'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="px-8 py-8">
      <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Clients</h1>
      <p className="mt-1 text-sm text-ink-soft">{clients.length} clients</p>

      {error && <p className="mt-4 text-sm text-brick">{error}</p>}

      <div className="mt-6 overflow-hidden rounded-xl border border-line bg-surface">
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
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-ink-faint">
                    Loading…
                  </td>
                </tr>
              ) : clients.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-ink-faint">
                    No clients yet. Convert a positive lead to create one.
                  </td>
                </tr>
              ) : (
                clients.map((c) => (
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
                        <span className="whitespace-nowrap font-medium text-ink">
                          {c.companyName}
                        </span>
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
