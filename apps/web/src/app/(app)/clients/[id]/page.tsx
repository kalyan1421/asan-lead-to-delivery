'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import {
  DEAL_STATUSES,
  DM_PACKAGES,
  QUOTATION_STATUSES,
  type Client,
  type Deal,
  type DealStatus,
  type QuotationStatus,
  type SowDoc,
} from '@/lib/types';
import { DeliveryPanel } from './delivery-panel';

function inr(v?: string | number | null): string {
  if (v == null) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(v));
}

export default function ClientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [client, setClient] = useState<Client | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dealModal, setDealModal] = useState(false);

  const load = useCallback(async () => {
    try {
      setClient(await apiClient<Client>(`/clients/${id}`));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load client');
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (error) return <div className="px-8 py-8 text-brick">{error}</div>;
  if (!client) return <div className="px-8 py-8 text-ink-faint">Loading…</div>;

  const deals = client.deals ?? [];
  const totalValue = deals.reduce((sum, d) => sum + Number(d.sowAmount ?? 0), 0);
  const openValue = deals
    .filter((d) => d.status === 'OPEN')
    .reduce((sum, d) => sum + Number(d.sowAmount ?? 0), 0);

  return (
    <div className="px-8 py-8">
      <Link href="/clients" className="text-sm text-rust hover:underline">
        ← Back to clients
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">
            {client.companyName}
          </h1>
          <p className="mt-1 text-sm text-ink-soft">
            {client.industry ?? 'No industry'} · {client.pocName ?? 'No contact'}
            {client.pocEmail ? ` · ${client.pocEmail}` : ''}
          </p>
        </div>
        <button
          onClick={() => setDealModal(true)}
          className="rounded-lg bg-rust px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-rust-dark"
        >
          + New Deal
        </button>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="text-xs text-ink-soft">Total contract value</p>
          <p className="mt-1 font-display text-xl font-semibold text-ink">{inr(totalValue)}</p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="text-xs text-ink-soft">Open pipeline</p>
          <p className="mt-1 font-display text-xl font-semibold text-gold">{inr(openValue)}</p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="text-xs text-ink-soft">Deals</p>
          <p className="mt-1 font-display text-xl font-semibold text-ink">{deals.length}</p>
        </div>
      </div>

      <h2 className="mt-8 text-sm font-semibold uppercase tracking-wide text-ink-faint">
        Deals ({client.deals?.length ?? 0})
      </h2>
      <div className="mt-3 space-y-4">
        {(client.deals ?? []).length === 0 ? (
          <p className="text-sm text-ink-faint">No deals yet.</p>
        ) : (
          client.deals!.map((deal) => <DealCard key={deal.id} deal={deal} />)
        )}
      </div>

      {dealModal && (
        <NewDealModal
          clientId={client.id}
          onClose={() => setDealModal(false)}
          onCreated={() => {
            setDealModal(false);
            void load();
          }}
        />
      )}
    </div>
  );
}

function DealCard({ deal }: { deal: Deal }) {
  const [quotation, setQuotation] = useState<QuotationStatus>(deal.quotationStatus);
  const [status, setStatus] = useState<DealStatus>(deal.status);
  const [sows, setSows] = useState<SowDoc[]>([]);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showDelivery, setShowDelivery] = useState(false);

  const loadSows = useCallback(async () => {
    try {
      setSows(await apiClient<SowDoc[]>(`/deals/${deal.id}/sow`));
    } catch {
      /* ignore */
    }
  }, [deal.id]);

  useEffect(() => {
    void loadSows();
  }, [loadSows]);

  async function changeQuotation(next: QuotationStatus) {
    setQuotation(next);
    await apiClient(`/deals/${deal.id}/quotation`, {
      method: 'PATCH',
      body: JSON.stringify({ quotationStatus: next }),
    });
  }
  async function changeStatus(next: DealStatus) {
    setStatus(next);
    await apiClient(`/deals/${deal.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: next }),
    });
  }

  async function generateSow() {
    setGenerating(true);
    setError(null);
    try {
      const res = await apiClient<{ downloadUrl: string }>(`/deals/${deal.id}/sow`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      window.open(res.downloadUrl, '_blank');
      await loadSows();
      if (quotation === 'DRAFT') setQuotation('SENT');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'SOW generation failed');
    } finally {
      setGenerating(false);
    }
  }

  async function download(id: string) {
    const res = await apiClient<{ downloadUrl: string }>(`/sow/${id}/download`);
    window.open(res.downloadUrl, '_blank');
  }

  return (
    <div className="rounded-xl border border-line bg-surface p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="font-medium text-ink">{deal.title}</p>
          <p className="mt-1 text-sm text-ink-soft">
            {deal.type === 'TECH' ? 'Tech' : 'Digital Marketing'} · {inr(deal.sowAmount)}
          </p>
        </div>
        <div className="flex gap-2">
          <label className="text-xs">
            <span className="mb-1 block text-ink-soft">Quotation</span>
            <select
              className="input !py-1 text-xs"
              value={quotation}
              onChange={(e) => changeQuotation(e.target.value as QuotationStatus)}
            >
              {QUOTATION_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs">
            <span className="mb-1 block text-ink-soft">Status</span>
            <select
              className="input !py-1 text-xs"
              value={status}
              onChange={(e) => changeStatus(e.target.value as DealStatus)}
            >
              {DEAL_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="mt-4 border-t border-line pt-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-faint">
            SOW documents ({sows.length})
          </span>
          <button
            onClick={generateSow}
            disabled={generating}
            className="rounded-lg bg-ink px-3 py-1.5 text-xs font-medium text-paper transition-colors hover:bg-ink/85 disabled:opacity-60"
          >
            {generating ? 'Generating…' : 'Generate SOW'}
          </button>
        </div>
        {error && <p className="mt-2 text-xs text-brick">{error}</p>}
        {sows.length > 0 && (
          <ul className="mt-3 space-y-1">
            {sows.map((s) => (
              <li
                key={s.id}
                className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-sm"
              >
                <span className="text-ink-soft">
                  v{s.version} · {new Date(s.createdAt).toLocaleDateString('en-IN')}
                  {s.generatedBy ? ` · ${s.generatedBy.fullName}` : ''}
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

      <div className="mt-4 border-t border-line pt-3">
        <button
          onClick={() => setShowDelivery((v) => !v)}
          className="text-xs font-semibold uppercase tracking-wide text-ink-faint hover:text-ink-soft"
        >
          {showDelivery ? '▾' : '▸'} Delivery
        </button>
        {showDelivery && (
          <div className="mt-3">
            <DeliveryPanel deal={deal} />
          </div>
        )}
      </div>
    </div>
  );
}

function NewDealModal({
  clientId,
  onClose,
  onCreated,
}: {
  clientId: string;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [type, setType] = useState('TECH');
  const [title, setTitle] = useState('');
  const [sowAmount, setSowAmount] = useState('');
  const [packageKey, setPackageKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function applyPackage(key: string) {
    setPackageKey(key);
    const pkg = DM_PACKAGES.find((p) => p.key === key);
    if (pkg) {
      setTitle(`${pkg.label} Package`);
      setSowAmount(String(pkg.monthlyAmount));
    }
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const deal = await apiClient<{ id: string }>('/deals', {
        method: 'POST',
        body: JSON.stringify({
          clientId,
          type,
          title,
          ...(sowAmount ? { sowAmount: Number(sowAmount) } : {}),
        }),
      });

      const pkg = DM_PACKAGES.find((p) => p.key === packageKey);
      if (pkg) {
        const eng = await apiClient<{ id: string }>('/dm-engagements', {
          method: 'POST',
          body: JSON.stringify({ dealId: deal.id }),
        });
        await apiClient(`/dm-engagements/${eng.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            services: Object.fromEntries(pkg.services.map((s) => [s, true])),
          }),
        });
      }

      onCreated();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create deal');
      setSaving(false);
    }
  }

  const selectedPackage = DM_PACKAGES.find((p) => p.key === packageKey);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 px-4">
      <div className="w-full max-w-md rounded-xl bg-surface p-6 shadow-xl">
        <h2 className="mb-4 font-display text-lg font-semibold text-ink">New Deal</h2>
        <div className="space-y-3">
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink">Type</span>
            <select
              className="input"
              value={type}
              onChange={(e) => {
                setType(e.target.value);
                if (e.target.value !== 'DIGITAL_MARKETING') setPackageKey('');
              }}
            >
              <option value="TECH">Tech</option>
              <option value="DIGITAL_MARKETING">Digital Marketing</option>
            </select>
          </label>

          {type === 'DIGITAL_MARKETING' && (
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink">Package (optional)</span>
              <select
                className="input"
                value={packageKey}
                onChange={(e) => applyPackage(e.target.value)}
              >
                <option value="">Custom — no package</option>
                {DM_PACKAGES.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label} — ₹{p.monthlyAmount.toLocaleString('en-IN')}/mo
                    {p.popular ? ' (Most popular)' : ''}
                  </option>
                ))}
              </select>
              {selectedPackage && (
                <span className="mt-1 block rounded-lg bg-surface-sunken p-2 text-xs text-ink-soft">
                  {selectedPackage.tagline}. ₹{selectedPackage.gstAmount.toLocaleString('en-IN')}
                  /mo incl. 18% GST. Enables:{' '}
                  {selectedPackage.services.map((s) => s.replace('_', ' ')).join(', ')}.
                  {selectedPackage.unmodeled && (
                    <> Not tracked in-app yet: {selectedPackage.unmodeled.join(', ')}.</>
                  )}
                </span>
              )}
            </label>
          )}

          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink">Title *</span>
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink">SOW amount (₹)</span>
            <input
              className="input"
              inputMode="numeric"
              value={sowAmount}
              onChange={(e) => setSowAmount(e.target.value)}
            />
          </label>
        </div>
        {error && <p className="mt-3 text-sm text-brick">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button onClick={onClose} className="rounded-lg px-3 py-2 text-sm text-ink-soft hover:bg-surface-sunken">
            Cancel
          </button>
          <button
            disabled={saving || !title.trim()}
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
