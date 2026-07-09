'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { apiClient, apiDownload } from '@/lib/api-client';
import {
  CALENDAR_STATUS_COLOR,
  CALENDAR_STATUSES,
  DEAL_STATUSES,
  DM_SERVICES,
  gstBreakdown,
  inr,
  PROJECT_ROLE_LABEL,
  PROJECT_ROLES,
  QUOTATION_STATUSES,
  type CalendarEntry,
  type Client,
  type Deal,
  type DealStatus,
  type DmEngagement,
  type Package,
  type ProjectMember,
  type ProjectRole,
  type QuotationStatus,
  type SowDoc,
  type TeamMember,
  type TechProject,
} from '@/lib/types';
import { Modal } from '@/components/modal';
import { ContactActions } from '@/components/contact-actions';
import { Skeleton, SkeletonDetailPage } from '@/components/skeleton';
import { DeliveryPanel } from './delivery-panel';

type ClientTab = 'overview' | 'delivery' | 'calendar' | 'reports';
const CLIENT_TABS: { key: ClientTab; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'delivery', label: 'Delivery' },
  { key: 'calendar', label: 'Calendar' },
  { key: 'reports', label: 'Reports' },
];

export function ClientDetailPage() {
  return (
    <Suspense fallback={<SkeletonDetailPage />}>
      <ClientDetail />
    </Suspense>
  );
}

function ClientDetail() {
  const router = useRouter();
  const pathname = usePathname();
  // Static export has no server, so the id baked into this page at build time
  // is just a placeholder shell (see generateStaticParams in page.tsx) — the
  // real id is whatever Firebase Hosting's rewrite actually sent the browser
  // to, which only the live pathname reflects.
  const id = pathname.split('/').filter(Boolean).pop() ?? '';
  const searchParams = useSearchParams();
  const rawTab = searchParams.get('tab');
  const tab: ClientTab = CLIENT_TABS.some((t) => t.key === rawTab)
    ? (rawTab as ClientTab)
    : 'overview';
  const setTab = (t: ClientTab) => {
    const sp = new URLSearchParams(searchParams.toString());
    if (t === 'overview') sp.delete('tab');
    else sp.set('tab', t);
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const [client, setClient] = useState<Client | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dealModal, setDealModal] = useState(false);
  const [assetsModal, setAssetsModal] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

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
  if (!client) return <SkeletonDetailPage />;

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
          {(client.pocPhone || client.pocEmail) && (
            <div className="mt-2">
              <ContactActions phone={client.pocPhone} email={client.pocEmail} />
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {client.driveUrl ? (
            <>
              <a
                href={client.driveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm font-medium text-ink-soft transition-colors hover:border-rust/40 hover:text-rust"
              >
                <FolderIcon /> Assets
              </a>
              <button
                onClick={() => setAssetsModal(true)}
                title="Edit assets link"
                className="rounded-lg border border-line px-2.5 py-2 text-ink-soft transition-colors hover:bg-surface-sunken"
              >
                <EditIcon />
              </button>
            </>
          ) : (
            <button
              onClick={() => setAssetsModal(true)}
              className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm font-medium text-ink-soft transition-colors hover:border-rust/40 hover:text-rust"
            >
              <FolderIcon /> + Assets
            </button>
          )}
          <button
            onClick={() => setDealModal(true)}
            className="rounded-lg bg-rust px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-rust-dark"
          >
            + New Deal
          </button>
        </div>
      </div>

      <div className="mt-6 flex gap-1 border-b border-line">
        {CLIENT_TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
              tab === t.key
                ? 'border-rust text-rust'
                : 'border-transparent text-ink-soft hover:text-ink'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-line bg-surface p-4">
              <p className="text-xs text-ink-soft">Deal value (sum)</p>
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
        </>
      )}

      {tab === 'delivery' && <ClientDelivery clientId={client.id} reloadKey={reloadKey} />}
      {tab === 'calendar' && <ClientCalendar clientId={client.id} reloadKey={reloadKey} />}
      {tab === 'reports' && (
        <ClientReports clientId={client.id} companyName={client.companyName} reloadKey={reloadKey} />
      )}

      {dealModal && (
        <NewDealModal
          clientId={client.id}
          onClose={() => setDealModal(false)}
          onCreated={() => {
            setDealModal(false);
            void load();
            setReloadKey((k) => k + 1);
          }}
        />
      )}

      {assetsModal && (
        <AssetsModal
          client={client}
          onClose={() => setAssetsModal(false)}
          onSaved={() => {
            setAssetsModal(false);
            void load();
          }}
        />
      )}
    </div>
  );
}

function AssetsModal({
  client,
  onClose,
  onSaved,
}: {
  client: Client;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [url, setUrl] = useState(client.driveUrl ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(value: string) {
    setSaving(true);
    setError(null);
    try {
      await apiClient(`/clients/${client.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ driveUrl: value.trim() }),
      });
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save assets link');
      setSaving(false);
    }
  }

  return (
    <Modal onClose={onClose} className="w-full max-w-md rounded-xl bg-surface p-6 shadow-xl">
        <h2 className="mb-1 font-display text-lg font-semibold text-ink">Assets link</h2>
        <p className="mb-4 text-sm text-ink-soft">
          Paste the Google Drive (or any) folder link for this client&apos;s creatives, brand
          files and documents.
        </p>
        <input
          className="input"
          value={url}
          autoFocus
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://drive.google.com/drive/folders/…"
        />
        {client.driveUrl && (
          <a
            href={client.driveUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-block text-xs font-medium text-rust hover:underline"
          >
            Open current link ↗
          </a>
        )}
        {error && <p className="mt-3 text-sm text-brick">{error}</p>}
        <div className="mt-5 flex items-center justify-between gap-2">
          {client.driveUrl ? (
            <button
              disabled={saving}
              onClick={() => save('')}
              className="rounded-lg px-3 py-2 text-sm text-brick hover:bg-brick-bg disabled:opacity-60"
            >
              Remove
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="rounded-lg px-3 py-2 text-sm text-ink-soft hover:bg-surface-sunken"
            >
              Cancel
            </button>
            <button
              disabled={saving || !url.trim()}
              onClick={() => save(url)}
              className="rounded-lg bg-rust px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-rust-dark disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
    </Modal>
  );
}

function FolderIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z" />
    </svg>
  );
}

function EditIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

// ── Delivery tab: this client's tech projects + DM engagements ──────────
function ClientDelivery({ clientId, reloadKey }: { clientId: string; reloadKey: number }) {
  const [tech, setTech] = useState<TechProject[]>([]);
  const [dm, setDm] = useState<DmEngagement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.allSettled([
      apiClient<TechProject[]>(`/tech-projects?clientId=${clientId}`),
      apiClient<DmEngagement[]>(`/dm-engagements?clientId=${clientId}`),
    ]).then(([t, d]) => {
      if (t.status === 'fulfilled') setTech(t.value);
      if (d.status === 'fulfilled') setDm(d.value);
      setLoading(false);
    });
  }, [clientId, reloadKey]);

  if (loading) return (
    <div className="mt-6 space-y-2">
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-16 w-full" />
    </div>
  );
  if (!tech.length && !dm.length)
    return <p className="mt-6 text-sm text-ink-faint">No delivery started for this client yet.</p>;

  return (
    <div className="mt-6 space-y-8">
      {tech.length > 0 && (
        <section>
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-faint">
            Tech projects ({tech.length})
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {tech.map((tp) => {
              const done = (tp.milestones ?? []).filter((m) => m.done).length;
              const total = (tp.milestones ?? []).length;
              return (
                <div key={tp.id} className="rounded-xl border border-line bg-surface p-4">
                  <p className="font-medium text-ink">{tp.deal?.title ?? 'Deal'}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="rounded bg-surface-sunken px-1.5 py-0.5 text-xs text-ink-soft">
                      {tp.status.replace('_', ' ')}
                    </span>
                    <span className="text-xs text-ink-faint">{done}/{total} milestones</span>
                  </div>
                  {tp.stack.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {tp.stack.slice(0, 5).map((s) => (
                        <span key={s} className="rounded bg-surface-sunken px-1.5 py-0.5 font-mono text-[10px] text-ink-soft">
                          {s}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {dm.length > 0 && (
        <section>
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-faint">
            DM engagements ({dm.length})
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {dm.map((e) => {
              const active = DM_SERVICES.filter((s) => e.services?.[s.key]);
              return (
                <div key={e.id} className="rounded-xl border border-line bg-surface p-4">
                  <div className="flex items-start justify-between">
                    <p className="font-medium text-ink">{e.deal?.title ?? 'Deal'}</p>
                    <Link
                      href={`/calendar?engagementId=${e.id}`}
                      className="text-xs font-medium text-rust hover:underline"
                    >
                      Calendar →
                    </Link>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {active.slice(0, 6).map((s) => (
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
        </section>
      )}
    </div>
  );
}

// ── Calendar tab: this client's posts, grouped by production stage ──────
function ClientCalendar({ clientId, reloadKey }: { clientId: string; reloadKey: number }) {
  const [entries, setEntries] = useState<CalendarEntry[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    apiClient<CalendarEntry[]>(`/calendar?clientId=${clientId}`)
      .then(setEntries)
      .catch((e) => setErr(e instanceof Error ? e.message : 'Failed to load calendar'));
  }, [clientId, reloadKey]);

  if (err) {
    const roleBlocked = /role|forbidden/i.test(err);
    return (
      <p className="mt-6 text-sm text-ink-faint">
        {roleBlocked
          ? "Calendar isn't available for your role."
          : "Couldn't load the calendar — try again."}
      </p>
    );
  }
  if (!entries) return (
    <div className="mt-6 space-y-2">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
    </div>
  );
  if (entries.length === 0)
    return <p className="mt-6 text-sm text-ink-faint">No calendar posts for this client yet.</p>;

  return (
    <div className="mt-6">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm text-ink-soft">{entries.length} posts</p>
        <Link
          href={`/calendar?clientId=${clientId}`}
          className="text-xs font-medium text-rust hover:underline"
        >
          Open full calendar →
        </Link>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {CALENDAR_STATUSES.map((st) => {
          const items = entries.filter((e) => e.status === st);
          return (
            <div key={st} className="rounded-xl border border-line bg-surface-sunken p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className={`pill ${CALENDAR_STATUS_COLOR[st]}`}>{st}</span>
                <span className="text-xs text-ink-faint">{items.length}</span>
              </div>
              <div className="space-y-2">
                {items.length === 0 ? (
                  <p className="text-xs text-ink-faint">—</p>
                ) : (
                  items.map((e) => (
                    <div key={e.id} className="rounded-lg border border-line bg-surface p-2 text-xs">
                      <p className="font-medium text-ink">
                        {e.platform}
                        {e.postType ? ` · ${e.postType}` : ''}
                      </p>
                      <p className="text-ink-faint">
                        {new Date(e.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                      </p>
                      {e.assignedTo && <p className="text-ink-faint">{e.assignedTo.fullName}</p>}
                      {e.creativeUrl && (
                        <a
                          href={e.creativeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-rust hover:underline"
                        >
                          Creative ↗
                        </a>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Reports tab: this client's performance + export ─────────────────────
interface ClientReport {
  client: { id: string; companyName: string; industry?: string | null };
  financials: {
    monthlyBase: number;
    gst: number;
    total: number;
    oneTimeBase: number;
    dealCount: number;
    byStatus: Record<string, number>;
    deals: {
      id: string;
      title: string;
      type: string;
      status: string;
      quotationStatus: string;
      sowAmount: number | null;
      package: string | null;
    }[];
  };
  calendar: { total: number; completed: number; byStatus: Record<string, number> };
  delivery: { milestonesDone: number; milestonesTotal: number };
}

function ClientReports({
  clientId,
  companyName,
  reloadKey,
}: {
  clientId: string;
  companyName: string;
  reloadKey: number;
}) {
  const [rep, setRep] = useState<ClientReport | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    apiClient<ClientReport>(`/reports/client/${clientId}`)
      .then(setRep)
      .catch((e) => setErr(e instanceof Error ? e.message : 'Failed to load report'));
  }, [clientId, reloadKey]);

  if (err) return <p className="mt-6 text-sm text-brick">{err}</p>;
  if (!rep) return (
    <div className="mt-6 space-y-2">
      <Skeleton className="h-8 w-full" />
      <Skeleton className="h-8 w-full" />
      <Skeleton className="h-8 w-2/3" />
    </div>
  );

  const { financials: f, calendar: c, delivery: d } = rep;
  const metrics: { label: string; value: string; tone?: string }[] = [
    { label: 'Monthly — DM (pre-GST)', value: inr(f.monthlyBase) },
    { label: '+ GST 18%', value: inr(f.gst) },
    { label: 'Monthly total', value: inr(f.total), tone: 'text-moss' },
    { label: 'One-time — Tech', value: inr(f.oneTimeBase) },
    { label: 'Deals', value: String(f.dealCount) },
    { label: 'Posts (total)', value: String(c.total) },
    { label: 'Posts completed', value: String(c.completed), tone: 'text-moss' },
    { label: 'Milestones', value: `${d.milestonesDone}/${d.milestonesTotal}` },
  ];

  return (
    <div className="mt-6 space-y-6">
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => apiDownload(`/reports/client/${clientId}/export.pdf`, `${companyName}-report.pdf`)}
          className="rounded-lg border border-line px-3 py-2 text-sm font-medium text-ink-soft transition-colors hover:border-rust/40 hover:text-rust"
        >
          Export PDF
        </button>
        <button
          onClick={() => apiDownload(`/reports/client/${clientId}/export.xlsx`, `${companyName}-report.xlsx`)}
          className="rounded-lg border border-line px-3 py-2 text-sm font-medium text-ink-soft transition-colors hover:border-rust/40 hover:text-rust"
        >
          Export Excel
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {metrics.map((m) => (
          <div key={m.label} className="rounded-xl border border-line bg-surface p-4">
            <p className="text-xs text-ink-soft">{m.label}</p>
            <p className={`mt-1 font-display text-xl font-semibold ${m.tone ?? 'text-ink'}`}>
              {m.value}
            </p>
          </div>
        ))}
      </div>

      {f.deals.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-sunken text-left text-xs uppercase tracking-wide text-ink-soft">
                <tr>
                  <th className="px-4 py-2">Deal</th>
                  <th className="px-4 py-2">Type</th>
                  <th className="px-4 py-2">Package</th>
                  <th className="px-4 py-2">Status</th>
                  <th className="px-4 py-2">Monthly</th>
                </tr>
              </thead>
              <tbody>
                {f.deals.map((deal) => (
                  <tr key={deal.id} className="border-t border-line">
                    <td className="px-4 py-2 font-medium text-ink">{deal.title}</td>
                    <td className="px-4 py-2 text-ink-soft">
                      {deal.type === 'TECH' ? 'Tech' : 'Digital Mktg'}
                    </td>
                    <td className="px-4 py-2 text-ink-soft">{deal.package ?? '—'}</td>
                    <td className="px-4 py-2 text-ink-soft">{deal.status}</td>
                    <td className="px-4 py-2 font-mono text-xs text-ink-soft">
                      {inr(deal.sowAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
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
  const [showTeam, setShowTeam] = useState(false);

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

      <div className="mt-4 border-t border-line pt-3">
        <button
          onClick={() => setShowTeam((v) => !v)}
          className="text-xs font-semibold uppercase tracking-wide text-ink-faint hover:text-ink-soft"
        >
          {showTeam ? '▾' : '▸'} Team
        </button>
        {showTeam && (
          <div className="mt-3">
            <DealTeam dealId={deal.id} />
          </div>
        )}
      </div>
    </div>
  );
}

// ── Project team: fixed 4 role slots per deal ────────────────────────────
function DealTeam({ dealId }: { dealId: string }) {
  const [members, setMembers] = useState<ProjectMember[] | null>(null);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setMembers(await apiClient<ProjectMember[]>(`/deals/${dealId}/team`));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load team');
    }
  }, [dealId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    apiClient<TeamMember[]>('/users')
      .then(setTeam)
      .catch(() => setTeam([]));
  }, []);

  async function assign(role: ProjectRole, userId: string) {
    setErr(null);
    try {
      if (userId) {
        await apiClient(`/deals/${dealId}/team/${role}`, {
          method: 'PUT',
          body: JSON.stringify({ userId }),
        });
      } else {
        await apiClient(`/deals/${dealId}/team/${role}`, { method: 'DELETE' });
      }
      void load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to assign role');
    }
  }

  if (!members) return (
    <div className="space-y-2">
      <Skeleton className="h-6 w-full" />
      <Skeleton className="h-6 w-full" />
    </div>
  );

  return (
    <div className="space-y-2">
      {PROJECT_ROLES.map((role) => {
        const member = members.find((m) => m.role === role);
        return (
          <label key={role} className="flex items-center justify-between gap-2 text-xs">
            <span className="text-ink-soft">{PROJECT_ROLE_LABEL[role]}</span>
            <select
              className="input !w-40 !py-1 text-xs"
              value={member?.user.id ?? ''}
              onChange={(e) => void assign(role, e.target.value)}
            >
              <option value="">Unassigned</option>
              {team.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName}
                </option>
              ))}
            </select>
          </label>
        );
      })}
      {err && <p className="text-xs text-brick">{err}</p>}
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
  const [packages, setPackages] = useState<Package[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient<Package[]>('/packages')
      .then((ps) => setPackages(ps.filter((p) => p.active)))
      .catch(() => setPackages([]));
  }, []);

  function applyPackage(key: string) {
    setPackageKey(key);
    const pkg = packages.find((p) => p.key === key);
    if (pkg) {
      setTitle(`${pkg.label} Package`);
      setSowAmount(String(pkg.monthlyAmount));
    }
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const pkg = packages.find((p) => p.key === packageKey);
      const pkgServices = pkg
        ? Object.fromEntries(pkg.services.map((s) => [s, true]))
        : undefined;
      const deal = await apiClient<{ id: string }>('/deals', {
        method: 'POST',
        body: JSON.stringify({
          clientId,
          type,
          title,
          ...(sowAmount ? { sowAmount: Number(sowAmount) } : {}),
          ...(packageKey ? { package: packageKey } : {}),
          ...(pkgServices ? { services: pkgServices } : {}),
        }),
      });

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

  const selectedPackage = packages.find((p) => p.key === packageKey);

  return (
    <Modal onClose={onClose} className="w-full max-w-md rounded-xl bg-surface p-6 shadow-xl">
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
                {packages.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label} — {inr(p.monthlyAmount)}/mo
                  </option>
                ))}
              </select>
              {selectedPackage && (
                <span className="mt-1 block rounded-lg bg-surface-sunken p-2 text-xs text-ink-soft">
                  {selectedPackage.tagline}. {inr(gstBreakdown(Number(selectedPackage.monthlyAmount)).total)}
                  /mo incl. 18% GST. Enables:{' '}
                  {selectedPackage.services.map((s) => s.replace('_', ' ')).join(', ')}.
                </span>
              )}
            </label>
          )}

          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink">Title *</span>
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink">Monthly amount (₹, pre-GST)</span>
            <input
              className="input"
              inputMode="numeric"
              value={sowAmount}
              onChange={(e) => setSowAmount(e.target.value.replace(/[^0-9]/g, ''))}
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
    </Modal>
  );
}
