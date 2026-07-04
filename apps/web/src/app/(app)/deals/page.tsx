'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import type { Deal } from '@/lib/types';

function inr(v?: string | number | null): string {
  if (v == null) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(v));
}

const QUOTATION_COLOR: Record<string, string> = {
  DRAFT: 'bg-stone-bg text-stone',
  SENT: 'bg-teal-bg text-teal',
  APPROVED: 'bg-moss-bg text-moss',
  REJECTED: 'bg-brick-bg text-brick',
};
const STATUS_COLOR: Record<string, string> = {
  OPEN: 'bg-gold-bg text-gold',
  WON: 'bg-moss text-white',
  LOST: 'bg-brick-bg text-brick',
};

export default function DealsPage() {
  const router = useRouter();
  const [deals, setDeals] = useState<Deal[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient<Deal[]>('/deals')
      .then(setDeals)
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load deals'))
      .finally(() => setLoading(false));
  }, []);

  const pipeline = deals
    .filter((d) => d.status === 'OPEN')
    .reduce((sum, d) => sum + Number(d.sowAmount ?? 0), 0);

  return (
    <div className="px-8 py-8">
      <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Deals</h1>
      <p className="mt-1 text-sm text-ink-soft">
        {deals.length} deals · open pipeline {inr(pipeline)}
      </p>

      {error && <p className="mt-4 text-sm text-brick">{error}</p>}

      <div className="mt-6 overflow-hidden rounded-xl border border-line bg-surface">
        <table className="w-full text-sm">
          <thead className="bg-surface-sunken text-left text-xs uppercase tracking-wide text-ink-soft">
            <tr>
              <th className="px-4 py-3">Deal</th>
              <th className="px-4 py-3">Client</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Quotation</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">SOWs</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-ink-faint">
                  Loading…
                </td>
              </tr>
            ) : deals.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-ink-faint">
                  No deals yet.
                </td>
              </tr>
            ) : (
              deals.map((d) => (
                <tr
                  key={d.id}
                  onClick={() => d.client && router.push(`/clients/${d.client.id}`)}
                  className="cursor-pointer border-t border-line transition-colors hover:bg-surface-sunken/60"
                >
                  <td className="px-4 py-3 font-medium text-ink">{d.title}</td>
                  <td className="px-4 py-3 text-ink-soft">{d.client?.companyName ?? '—'}</td>
                  <td className="px-4 py-3 text-ink-soft">
                    {d.type === 'TECH' ? 'Tech' : 'Digital Mktg'}
                  </td>
                  <td className="px-4 py-3 font-mono text-ink-soft">{inr(d.sowAmount)}</td>
                  <td className="px-4 py-3">
                    <span className={`pill ${QUOTATION_COLOR[d.quotationStatus]}`}>
                      {d.quotationStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`pill ${STATUS_COLOR[d.status]}`}>
                      {d.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-ink-soft">{d._count?.sowDocs ?? 0}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
