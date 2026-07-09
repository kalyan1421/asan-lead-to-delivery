'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { useMe } from '@/lib/use-me';
import { SkeletonDetailPage } from '@/components/skeleton';
import { Modal } from '@/components/modal';
import { ContactActions } from '@/components/contact-actions';
import {
  DM_SERVICES,
  gstBreakdown,
  inr,
  LEAD_STATUSES,
  STATUS_COLOR,
  TEMP_COLOR,
  type FollowupChannel,
  type Lead,
  type LeadStatus,
  type Package,
} from '@/lib/types';

const CHANNELS: FollowupChannel[] = ['CALL', 'MESSAGE', 'EMAIL', 'VISIT'];

function fmt(d?: string | null): string {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function LeadDetailPage() {
  // Static export has no server, so the id baked into this page at build time
  // is just a placeholder shell (see generateStaticParams in page.tsx) — the
  // real id is whatever Firebase Hosting's rewrite actually sent the browser
  // to, which only the live pathname reflects.
  const pathname = usePathname();
  const id = pathname.split('/').filter(Boolean).pop() ?? '';
  const router = useRouter();
  const me = useMe();
  const [lead, setLead] = useState<Lead | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [convertOpen, setConvertOpen] = useState(false);
  const [lostOpen, setLostOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      setLead(await apiClient<Lead>(`/leads/${id}`));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load lead');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function changeStatus(status: LeadStatus, lostReason?: string) {
    if (!lead) return;
    await apiClient(`/leads/${lead.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(lostReason ? { status, lostReason } : { status }),
    });
    void load();
  }

  // Moving to LOST opens a reason prompt; CONVERTED opens the Convert-to-Client
  // modal (converting must create the Client record, not just flip the status
  // field) — every other status changes directly.
  function onStatusSelect(next: LeadStatus) {
    if (next === 'LOST') setLostOpen(true);
    else if (next === 'CONVERTED') setConvertOpen(true);
    else void changeStatus(next);
  }

  async function deleteLead() {
    if (!lead) return;
    if (!window.confirm(`Delete "${lead.name}"? This can't be undone.`)) return;
    setDeleting(true);
    try {
      await apiClient(`/leads/${lead.id}`, { method: 'DELETE' });
      router.push('/leads');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to delete lead');
      setDeleting(false);
    }
  }

  if (loading) return <SkeletonDetailPage />;
  if (error || !lead)
    return <div className="px-8 py-8 text-brick">{error ?? 'Not found'}</div>;

  return (
    <div className="px-8 py-8">
      <Link href="/leads" className="text-sm text-rust hover:underline">
        ← Back to leads
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">
            {lead.name}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className={`pill ${STATUS_COLOR[lead.status]}`}>
              {lead.status.replace('_', ' ')}
            </span>
            <span className={`pill ${TEMP_COLOR[lead.temperature]}`}>
              {lead.temperature}
            </span>
            <span className="text-xs text-ink-faint">
              {lead.track === 'TECH' ? 'Tech' : 'Digital Marketing'}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          {!lead.client && lead.status !== 'CONVERTED' && (
            <button
              onClick={() => setConvertOpen(true)}
              className="rounded-lg bg-moss px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-moss/85"
            >
              Convert to client
            </button>
          )}
          {lead.client && (
            <Link
              href={`/clients/${lead.client.id}`}
              className="rounded-lg border border-moss/30 bg-moss-bg px-3 py-2 text-sm font-medium text-moss transition-colors hover:bg-moss-bg/70"
            >
              View client →
            </Link>
          )}
          <label className="text-sm">
            <span className="mb-1 block font-medium text-ink-soft">Move to</span>
            <select
              value={lead.status}
              onChange={(e) => onStatusSelect(e.target.value as LeadStatus)}
              className="input"
            >
              {LEAD_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace('_', ' ')}
                </option>
              ))}
            </select>
          </label>
          {me?.role === 'ADMIN' && (
            <button
              onClick={deleteLead}
              disabled={deleting}
              className="rounded-lg border border-brick/30 bg-brick-bg px-3 py-2 text-sm font-medium text-brick transition-colors hover:bg-brick-bg/70 disabled:opacity-60"
            >
              {deleting ? 'Deleting…' : 'Delete lead'}
            </button>
          )}
        </div>
      </div>
      {convertOpen && (
        <ConvertModal
          lead={lead}
          onClose={() => setConvertOpen(false)}
          onConverted={(clientId) => router.push(`/clients/${clientId}`)}
        />
      )}

      {lostOpen && (
        <LostReasonModal
          onClose={() => setLostOpen(false)}
          onConfirm={async (reason) => {
            await changeStatus('LOST', reason);
            setLostOpen(false);
          }}
        />
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-line bg-surface p-5 lg:col-span-1">
          <h2 className="mb-3 text-sm font-semibold text-ink">Details</h2>
          <dl className="space-y-2 text-sm">
            <Row label="Phone" value={lead.contactPhone ?? '—'} />
            <Row label="Email" value={lead.contactEmail ?? '—'} />
            <Row label="Source" value={lead.source ?? '—'} />
            <Row label="Next action" value={fmt(lead.nextActionDate)} />
            <Row label="Created" value={fmt(lead.createdAt)} />
          </dl>
          {(lead.contactPhone || lead.contactEmail) && (
            <div className="mt-3">
              <ContactActions phone={lead.contactPhone} email={lead.contactEmail} />
            </div>
          )}
          {lead.status === 'LOST' && lead.lostReason && (
            <div className="mt-4">
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-ink-faint">
                Lost reason
              </p>
              <p className="text-sm text-brick">{lead.lostReason}</p>
            </div>
          )}
          {lead.requirementNote && (
            <div className="mt-4">
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-ink-faint">
                Requirement
              </p>
              <p className="text-sm text-ink-soft">{lead.requirementNote}</p>
            </div>
          )}
        </div>

        <div className="lg:col-span-2">
          <AddFollowup leadId={lead.id} onAdded={load} />
          <Timeline lead={lead} />
        </div>
      </div>
    </div>
  );
}

function ConvertModal({
  lead,
  onClose,
  onConverted,
}: {
  lead: Lead;
  onClose: () => void;
  onConverted: (clientId: string) => void;
}) {
  const [form, setForm] = useState({
    companyName: lead.name,
    industry: '',
    pocName: lead.name,
    pocPhone: lead.contactPhone ?? '',
    pocEmail: lead.contactEmail ?? '',
    address: '',
  });
  const [withDeal, setWithDeal] = useState(true);
  const [dealType, setDealType] = useState<Lead['track']>(lead.track);
  const [packageKey, setPackageKey] = useState<string>(
    lead.track === 'TECH' ? 'CUSTOM' : '',
  );
  const [title, setTitle] = useState(`${lead.name} — engagement`);
  const [amount, setAmount] = useState(''); // monthly, pre-GST base
  const [services, setServices] = useState<Record<string, boolean>>({});
  const [packages, setPackages] = useState<Package[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (f: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((s) => ({ ...s, [f]: e.target.value }));

  useEffect(() => {
    apiClient<Package[]>('/packages')
      .then((ps) => setPackages(ps.filter((p) => p.active)))
      .catch(() => setPackages([]));
  }, []);

  // Picking a package fills the monthly amount and pre-checks its services;
  // both stay editable afterwards (fixed price + override).
  function selectPackage(key: string) {
    setPackageKey(key);
    if (key === 'CUSTOM') return;
    const pkg = packages.find((p) => p.key === key);
    if (pkg) {
      setAmount(String(pkg.monthlyAmount));
      setServices(Object.fromEntries(pkg.services.map((s) => [s, true])));
    }
  }

  function changeType(t: Lead['track']) {
    setDealType(t);
    setServices({});
    setAmount('');
    // Tech has no predefined tiers yet — go straight to a custom amount.
    setPackageKey(t === 'TECH' ? 'CUSTOM' : '');
  }

  const pricing = gstBreakdown(Number(amount));

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = { companyName: form.companyName };
      for (const k of ['industry', 'pocName', 'pocPhone', 'pocEmail', 'address'] as const) {
        if (form[k].trim()) payload[k] = form[k].trim();
      }
      if (withDeal) {
        const selected = Object.fromEntries(
          Object.entries(services).filter(([, v]) => v),
        );
        payload.deal = {
          type: dealType,
          title,
          ...(Number(amount) > 0 ? { sowAmount: Number(amount) } : {}),
          ...(packageKey ? { package: packageKey } : {}),
          ...(Object.keys(selected).length ? { services: selected } : {}),
        };
      }
      const client = await apiClient<{ id: string }>(`/clients/convert/${lead.id}`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      onConverted(client.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to convert');
      setSaving(false);
    }
  }

  return (
    <Modal onClose={onClose} className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-surface p-6 shadow-xl">
        <h2 className="mb-4 font-display text-lg font-semibold text-ink">Convert to client</h2>
        <div className="grid grid-cols-2 gap-3">
          <label className="col-span-2 text-sm">
            <span className="mb-1 block font-medium text-ink">Company *</span>
            <input className="input" value={form.companyName} onChange={set('companyName')} />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium text-ink">Industry</span>
            <input className="input" value={form.industry} onChange={set('industry')} />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium text-ink">Contact name</span>
            <input className="input" value={form.pocName} onChange={set('pocName')} />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium text-ink">Phone</span>
            <input className="input" value={form.pocPhone} onChange={set('pocPhone')} />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium text-ink">Email</span>
            <input className="input" value={form.pocEmail} onChange={set('pocEmail')} />
          </label>
          <label className="col-span-2 text-sm">
            <span className="mb-1 block font-medium text-ink">Address</span>
            <input className="input" value={form.address} onChange={set('address')} />
          </label>
        </div>

        <label className="mt-4 flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={withDeal}
            onChange={(e) => setWithDeal(e.target.checked)}
          />
          Open a deal now
        </label>

        {withDeal && (
          <div className="mt-3 space-y-3 rounded-lg bg-surface-sunken p-3">
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink">Deal type</span>
              <select
                className="input"
                value={dealType}
                onChange={(e) => changeType(e.target.value as Lead['track'])}
              >
                <option value="TECH">Tech</option>
                <option value="DIGITAL_MARKETING">Digital Marketing</option>
              </select>
            </label>

            {dealType === 'DIGITAL_MARKETING' ? (
              <div>
                <span className="mb-1 block text-sm font-medium text-ink">Package</span>
                <div className="grid grid-cols-2 gap-2">
                  {packages.map((p) => {
                    const active = packageKey === p.key;
                    return (
                      <button
                        key={p.key}
                        type="button"
                        onClick={() => selectPackage(p.key)}
                        className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                          active
                            ? 'border-moss bg-moss-bg'
                            : 'border-line bg-surface hover:border-moss/40'
                        }`}
                      >
                        <span className="text-sm font-semibold text-ink">{p.label}</span>
                        <div className="text-xs text-ink-soft">{inr(p.monthlyAmount)}/mo + GST</div>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => selectPackage('CUSTOM')}
                    className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                      packageKey === 'CUSTOM'
                        ? 'border-moss bg-moss-bg'
                        : 'border-line bg-surface hover:border-moss/40'
                    }`}
                  >
                    <span className="text-sm font-semibold text-ink">Custom</span>
                    <div className="text-xs text-ink-soft">Set your own amount</div>
                  </button>
                </div>
              </div>
            ) : (
              <p className="rounded-lg bg-surface px-3 py-2 text-xs text-ink-soft">
                Predefined tech packages aren&apos;t set up yet — enter a custom monthly amount below.
              </p>
            )}

            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink">Deal title</span>
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
            </label>

            {dealType === 'DIGITAL_MARKETING' && (
              <div>
                <span className="mb-1 block text-sm font-medium text-ink">Services</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {DM_SERVICES.map((s) => (
                    <label key={s.key} className="flex items-center gap-2 text-xs text-ink-soft">
                      <input
                        type="checkbox"
                        checked={!!services[s.key]}
                        onChange={() =>
                          setServices((prev) => ({ ...prev, [s.key]: !prev[s.key] }))
                        }
                      />
                      {s.label}
                    </label>
                  ))}
                </div>
              </div>
            )}

            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink">Monthly amount (₹, pre-GST)</span>
              <input
                className="input"
                inputMode="numeric"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="e.g. 40000"
              />
            </label>

            <div className="rounded-lg border border-line bg-surface px-3 py-2 text-sm">
              <div className="flex justify-between text-ink-soft">
                <span>Monthly (base)</span>
                <span>{inr(pricing.base)}</span>
              </div>
              <div className="flex justify-between text-ink-soft">
                <span>GST (18%)</span>
                <span>{inr(pricing.gst)}</span>
              </div>
              <div className="mt-1 flex justify-between border-t border-line pt-1 font-semibold text-ink">
                <span>Total / month</span>
                <span>{inr(pricing.total)}</span>
              </div>
            </div>
          </div>
        )}

        {error && <p className="mt-3 text-sm text-brick">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button onClick={onClose} className="rounded-lg px-3 py-2 text-sm text-ink-soft hover:bg-surface-sunken">
            Cancel
          </button>
          <button
            disabled={saving || !form.companyName.trim()}
            onClick={save}
            className="rounded-lg bg-moss px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-moss/85 disabled:opacity-60"
          >
            {saving ? 'Converting…' : 'Convert'}
          </button>
        </div>
    </Modal>
  );
}

function LostReasonModal({
  onClose,
  onConfirm,
}: {
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
}) {
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  async function confirm() {
    setSaving(true);
    try {
      await onConfirm(reason.trim());
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal onClose={onClose} className="w-full max-w-md rounded-xl bg-surface p-6 shadow-xl">
        <h2 className="mb-1 font-display text-lg font-semibold text-ink">Mark lead as lost</h2>
        <p className="mb-4 text-sm text-ink-soft">
          Why did this lead not convert? Capturing the reason helps spot patterns later.
        </p>
        <textarea
          className="input"
          rows={3}
          autoFocus
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Budget too low, chose a competitor, went silent…"
        />
        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="rounded-lg px-3 py-2 text-sm text-ink-soft hover:bg-surface-sunken"
          >
            Cancel
          </button>
          <button
            disabled={saving}
            onClick={confirm}
            className="rounded-lg bg-brick px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brick/85 disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Mark lost'}
          </button>
        </div>
    </Modal>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="font-medium text-ink">{value}</dd>
    </div>
  );
}

function AddFollowup({ leadId, onAdded }: { leadId: string; onAdded: () => void }) {
  const [channel, setChannel] = useState<FollowupChannel>('CALL');
  const [note, setNote] = useState('');
  const [outcome, setOutcome] = useState('');
  const [nextActionDate, setNextActionDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const payload: Record<string, string> = { leadId, channel };
      if (note.trim()) payload.note = note.trim();
      if (outcome.trim()) payload.outcome = outcome.trim();
      if (nextActionDate) payload.nextActionDate = nextActionDate;
      await apiClient('/followups', { method: 'POST', body: JSON.stringify(payload) });
      setNote('');
      setOutcome('');
      setNextActionDate('');
      onAdded();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to log follow-up');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mb-6 rounded-xl border border-line bg-surface p-5">
      <h2 className="mb-3 text-sm font-semibold text-ink">Log a follow-up</h2>
      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink-soft">Channel</span>
          <select
            className="input"
            value={channel}
            onChange={(e) => setChannel(e.target.value as FollowupChannel)}
          >
            {CHANNELS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink-soft">Next action date</span>
          <input
            type="date"
            className="input"
            value={nextActionDate}
            onChange={(e) => setNextActionDate(e.target.value)}
          />
        </label>
        <label className="col-span-2 text-sm">
          <span className="mb-1 block font-medium text-ink-soft">Note</span>
          <textarea
            className="input"
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <label className="col-span-2 text-sm">
          <span className="mb-1 block font-medium text-ink-soft">Outcome</span>
          <input className="input" value={outcome} onChange={(e) => setOutcome(e.target.value)} />
        </label>
      </div>
      {error && <p className="mt-2 text-sm text-brick">{error}</p>}
      <div className="mt-3 flex justify-end">
        <button
          disabled={saving}
          onClick={save}
          className="rounded-lg bg-rust px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-rust-dark disabled:opacity-60"
        >
          {saving ? 'Saving…' : 'Add follow-up'}
        </button>
      </div>
    </div>
  );
}

function Timeline({ lead }: { lead: Lead }) {
  const followups = lead.followups ?? [];
  return (
    <div className="rounded-xl border border-line bg-surface p-5">
      <h2 className="mb-3 text-sm font-semibold text-ink">
        Timeline ({followups.length})
      </h2>
      {followups.length === 0 ? (
        <p className="text-sm text-ink-faint">No follow-ups yet.</p>
      ) : (
        <ol className="space-y-4">
          {followups.map((f) => (
            <li key={f.id} className="border-l-2 border-line pl-4">
              <div className="flex items-center gap-2">
                <span className="rounded bg-surface-sunken px-1.5 py-0.5 font-mono text-xs font-medium text-ink-soft">
                  {f.channel}
                </span>
                <span className="text-xs text-ink-faint">
                  {new Date(f.createdAt).toLocaleString('en-IN')}
                </span>
                {f.loggedBy && (
                  <span className="text-xs text-ink-faint">· {f.loggedBy.fullName}</span>
                )}
              </div>
              {f.note && <p className="mt-1 text-sm text-ink-soft">{f.note}</p>}
              {f.outcome && (
                <p className="mt-1 text-xs text-ink-faint">Outcome: {f.outcome}</p>
              )}
              {f.nextActionDate && (
                <p className="mt-1 text-xs text-gold">
                  Next: {fmt(f.nextActionDate)}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
