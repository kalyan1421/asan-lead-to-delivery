'use client';

import { useEffect, useState } from 'react';
import { apiClient } from '@/lib/api-client';
import { SkeletonDetailPage } from '@/components/skeleton';

interface PortalSow {
  id: string;
  version: number;
  createdAt: string;
}
interface PortalDeal {
  id: string;
  title: string;
  type: 'TECH' | 'DIGITAL_MARKETING';
  sowAmount?: string | number | null;
  quotationStatus: string;
  status: string;
  sowDocs: PortalSow[];
}
interface PortalClient {
  id: string;
  companyName: string;
  industry?: string | null;
  pocName?: string | null;
  deals: PortalDeal[];
}

function inr(v?: string | number | null): string {
  if (v == null) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(v));
}

export default function PortalPage() {
  const [client, setClient] = useState<PortalClient | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient<PortalClient>('/portal/me')
      .then(setClient)
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load portal'));
  }, []);

  async function download(sowId: string) {
    const res = await apiClient<{ downloadUrl: string }>(`/portal/sow/${sowId}/download`);
    window.open(res.downloadUrl, '_blank');
  }

  if (error) return <div className="px-8 py-8 text-brick">{error}</div>;
  if (!client) return <SkeletonDetailPage />;

  return (
    <div className="px-8 py-8">
      <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">
        {client.companyName}
      </h1>
      <p className="mt-1 text-sm text-ink-soft">
        {client.industry ?? ''} {client.pocName ? `· ${client.pocName}` : ''}
      </p>

      <h2 className="mt-8 text-sm font-semibold uppercase tracking-wide text-ink-faint">
        Your engagements ({client.deals.length})
      </h2>
      <div className="mt-3 space-y-4">
        {client.deals.length === 0 ? (
          <p className="text-sm text-ink-faint">No engagements yet.</p>
        ) : (
          client.deals.map((deal) => (
            <div key={deal.id} className="rounded-xl border border-line bg-surface p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-medium text-ink">{deal.title}</p>
                  <p className="mt-0.5 text-sm text-ink-soft">
                    {deal.type === 'TECH' ? 'Technology' : 'Digital Marketing'} ·{' '}
                    {inr(deal.sowAmount)}
                  </p>
                </div>
                <span className="pill bg-stone-bg text-stone">{deal.status}</span>
              </div>

              <div className="mt-3 border-t border-line pt-3">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-faint">
                  Documents ({deal.sowDocs.length})
                </p>
                {deal.sowDocs.length === 0 ? (
                  <p className="text-sm text-ink-faint">No documents shared yet.</p>
                ) : (
                  <ul className="space-y-1">
                    {deal.sowDocs.map((s) => (
                      <li
                        key={s.id}
                        className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-sm"
                      >
                        <span className="text-ink-soft">
                          Statement of Work v{s.version} ·{' '}
                          {new Date(s.createdAt).toLocaleDateString('en-IN')}
                        </span>
                        <button
                          onClick={() => download(s.id)}
                          className="text-xs font-medium text-rust hover:underline"
                        >
                          Download
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
