'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { inr, type Deal, type DealStatus, type QuotationStatus } from '@/lib/types';
import { DateRangeFilter, inDateRange, type DateRange } from '@/components/date-range-filter';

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

  const [search, setSearch] = useState('');
  const [type, setType] = useState<'ALL' | 'TECH' | 'DIGITAL_MARKETING'>('ALL');
  const [status, setStatus] = useState<DealStatus | 'ALL'>('ALL');
  const [quotation, setQuotation] = useState<QuotationStatus | 'ALL'>('ALL');
  const [created, setCreated] = useState<DateRange>({});

  useEffect(() => {
    apiClient<Deal[]>('/deals')
      .then(setDeals)
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load deals'))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return deals.filter((d) => {
      if (type !== 'ALL' && d.type !== type) return false;
      if (status !== 'ALL' && d.status !== status) return false;
      if (quotation !== 'ALL' && d.quotationStatus !== quotation) return false;
      if (!inDateRange(d.createdAt, created)) return false;
      if (q) {
        const hay = `${d.title} ${d.client?.companyName ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [deals, search, type, status, quotation, created]);

  const pipeline = filtered
    .filter((d) => d.status === 'OPEN')
    .reduce((sum, d) => sum + Number(d.sowAmount ?? 0), 0);

  const filtersActive =
    type !== 'ALL' ||
    status !== 'ALL' ||
    quotation !== 'ALL' ||
    !!created.from ||
    !!created.to ||
    !!search.trim();

  return (
    <div className="px-8 py-8">
      <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Deals</h1>
      <p className="mt-1 text-sm text-ink-soft">
        {filtered.length}
        {filtersActive ? ` of ${deals.length}` : ''} deals · open pipeline {inr(pipeline)}
      </p>

      {error && <p className="mt-4 text-sm text-brick">{error}</p>}

      <div className="mt-6 mb-4 flex flex-wrap items-center gap-2">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search deal / client"
          className="input w-56 !py-1.5"
        />
        <select
          className="input !w-auto !py-1.5 text-xs"
          value={type}
          onChange={(e) => setType(e.target.value as typeof type)}
        >
          <option value="ALL">All types</option>
          <option value="TECH">Tech</option>
          <option value="DIGITAL_MARKETING">Digital Marketing</option>
        </select>
        <select
          className="input !w-auto !py-1.5 text-xs"
          value={status}
          onChange={(e) => setStatus(e.target.value as DealStatus | 'ALL')}
        >
          <option value="ALL">All statuses</option>
          <option value="OPEN">Open</option>
          <option value="WON">Won</option>
          <option value="LOST">Lost</option>
        </select>
        <select
          className="input !w-auto !py-1.5 text-xs"
          value={quotation}
          onChange={(e) => setQuotation(e.target.value as QuotationStatus | 'ALL')}
        >
          <option value="ALL">All quotations</option>
          <option value="DRAFT">Draft</option>
          <option value="SENT">Sent</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </select>
        <DateRangeFilter value={created} onChange={setCreated} />
        {filtersActive && (
          <button
            onClick={() => {
              setSearch('');
              setType('ALL');
              setStatus('ALL');
              setQuotation('ALL');
              setCreated({});
            }}
            className="text-xs font-medium text-rust hover:underline"
          >
            Clear
          </button>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-surface">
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
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-ink-faint">
                  {deals.length === 0 ? 'No deals yet.' : 'No deals match these filters.'}
                </td>
              </tr>
            ) : (
              filtered.map((d) => (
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
