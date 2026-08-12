'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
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
  serviceLabel,
  servicesForTrack,
  SOURCE_OPTIONS,
  STATUS_COLOR,
  TEMP_COLOR,
  TRACK_OPTIONS,
  trackLabel,
  type DealType,
  type FollowupChannel,
  type Lead,
  type LeadReminder,
  type LeadStatus,
  type LeadTrack,
  type Package,
  type ReminderItem,
  type ReminderType,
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
  // Kept apart from `error` — that one replaces the whole page, which would
  // throw away the lead the user just failed to delete.
  const [deleteError, setDeleteError] = useState<string | null>(null);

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
    // A converted lead takes its whole branch with it, so name what dies.
    const warning = lead.client
      ? `Delete "${lead.name}"?\n\nThis also deletes client "${lead.client.companyName}" and every deal, project, engagement and content-calendar entry under it. This can't be undone.`
      : `Delete "${lead.name}"? This can't be undone.`;
    if (!window.confirm(warning)) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await apiClient(`/leads/${lead.id}`, { method: 'DELETE' });
      router.push('/leads');
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : 'Failed to delete lead');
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
              {trackLabel(lead.track, 'long')}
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
      {deleteError && (
        <p className="mt-3 rounded-lg border border-brick/30 bg-brick-bg px-3 py-2 text-sm text-brick">
          {deleteError}
        </p>
      )}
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
        <DetailsCard lead={lead} onSaved={load} />

        <div className="lg:col-span-2">
          <RemindersCard leadId={lead.id} />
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
  // A deal is always one track (DealType has no BOTH), so a both-tracks lead
  // converts on Tech first and picks up its DM deal from the client page.
  const [dealType, setDealType] = useState<DealType>(
    lead.track === 'BOTH' ? 'TECH' : lead.track,
  );
  const [packageKey, setPackageKey] = useState<string>(
    lead.track === 'DIGITAL_MARKETING' ? '' : 'CUSTOM',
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

  function changeType(t: DealType) {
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
    <Modal onClose={onClose} className="w-full max-w-lg rounded-xl bg-surface p-6 shadow-xl">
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
                onChange={(e) => changeType(e.target.value as DealType)}
              >
                <option value="TECH">Tech</option>
                <option value="DIGITAL_MARKETING">Digital Marketing</option>
              </select>
            </label>
            {lead.track === 'BOTH' && (
              <p className="text-xs text-ink-faint">
                This lead wants both tracks. Open one deal here — add the other from the
                client page once it exists.
              </p>
            )}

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

// ── Details card ────────────────────────────────────────────────────────────
// Read view doubles as a due-status indicator: the Next-action tile is tinted by
// urgency (overdue = brick, today = gold, upcoming = teal) because that date is
// exactly what the daily reminder scan keys off (TDD §6.3). Clicking Edit flips
// the same card into an inline form — no modal — saving via PATCH /leads/:id.

type NextTone = 'brick' | 'gold' | 'teal';

const NEXT_TILE: Record<NextTone, string> = {
  brick: 'border-brick/30 bg-brick-bg/60',
  gold: 'border-gold/30 bg-gold-bg/50',
  teal: 'border-teal/25 bg-teal-bg/45',
};
const NEXT_ICON: Record<NextTone, string> = {
  brick: 'text-brick',
  gold: 'text-gold',
  teal: 'text-teal',
};
const NEXT_PILL: Record<NextTone, string> = {
  brick: 'bg-brick-bg text-brick',
  gold: 'bg-gold-bg text-gold',
  teal: 'bg-teal-bg text-teal',
};

/** Days from today (local, date-only) to the next action, with a label + tone. */
function nextActionState(iso?: string | null): { label: string; tone: NextTone } | null {
  if (!iso) return null;
  const asDay = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const diff = Math.round((asDay(new Date(iso)) - asDay(new Date())) / 86_400_000);
  if (diff < 0) return { label: `Overdue ${-diff}d`, tone: 'brick' };
  if (diff === 0) return { label: 'Due today', tone: 'gold' };
  if (diff === 1) return { label: 'Tomorrow', tone: 'teal' };
  return { label: `In ${diff}d`, tone: 'teal' };
}

/** ISO timestamp → the YYYY-MM-DD a <input type="date"> expects, in local time. */
function toDateInput(iso?: string | null): string {
  if (!iso) return '';
  return ymd(new Date(iso));
}

/** N days from today (local, midnight) as YYYY-MM-DD — for the quick presets. */
function presetDate(days: number): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return ymd(d);
}

function ymd(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function DetailsCard({ lead, onSaved }: { lead: Lead; onSaved: () => void }) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    contactPhone: '',
    contactEmail: '',
    sourcePreset: '',
    sourceCustom: '',
    requirementNote: '',
    temperature: lead.temperature,
    nextActionDate: '',
    track: lead.track,
    services: [] as string[],
  });
  const [scheduling, setScheduling] = useState(false);
  const [savingNext, setSavingNext] = useState(false);
  // The pending reminder the daily scan raised for THIS lead (if any). Reminders
  // are date-only shadows of nextActionDate, so at most one is live per lead.
  const [reminder, setReminder] = useState<ReminderItem | null>(null);

  useEffect(() => {
    let alive = true;
    apiClient<ReminderItem[]>('/reminders/mine')
      .then((rs) => alive && setReminder(rs.find((r) => r.entityId === lead.id) ?? null))
      .catch(() => alive && setReminder(null));
    return () => {
      alive = false;
    };
  }, [lead.id, lead.nextActionDate]);

  // Quick-reschedule the next action. Because a reminder is just a shadow of the
  // date, moving the date supersedes the old reminder — so resolve it too, and
  // the scan will re-arm on the new date. This is the "done → schedule next" loop.
  async function schedule(dateStr: string) {
    setSavingNext(true);
    setError(null);
    try {
      await apiClient(`/leads/${lead.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ nextActionDate: dateStr }),
      });
      if (reminder) {
        await apiClient(`/reminders/${reminder.id}/done`, { method: 'PATCH' }).catch(() => {});
      }
      setScheduling(false);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to reschedule');
    } finally {
      setSavingNext(false);
    }
  }

  function startEdit() {
    const src = lead.source ?? '';
    const isPreset = SOURCE_OPTIONS.includes(src);
    setForm({
      contactPhone: lead.contactPhone ?? '',
      contactEmail: lead.contactEmail ?? '',
      sourcePreset: src ? (isPreset ? src : 'OTHER') : '',
      sourceCustom: isPreset ? '' : src,
      requirementNote: lead.requirementNote ?? '',
      temperature: lead.temperature,
      nextActionDate: toDateInput(lead.nextActionDate),
      track: lead.track,
      services: lead.services ?? [],
    });
    setError(null);
    setEditing(true);
  }

  function changeTrack(t: LeadTrack) {
    // Keep only the services that exist under the newly-selected track.
    const valid = new Set(servicesForTrack(t).map((s) => s.key));
    setForm((s) => ({ ...s, track: t, services: s.services.filter((k) => valid.has(k)) }));
  }

  function toggleService(key: string) {
    setForm((s) => ({
      ...s,
      services: s.services.includes(key)
        ? s.services.filter((k) => k !== key)
        : [...s.services, key],
    }));
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const source =
        form.sourcePreset === 'OTHER' ? form.sourceCustom.trim() : form.sourcePreset;
      const payload: Record<string, unknown> = {
        contactPhone: form.contactPhone.trim(),
        contactEmail: form.contactEmail.trim(),
        source,
        requirementNote: form.requirementNote.trim(),
        temperature: form.temperature,
        track: form.track,
        services: form.services,
      };
      // A cleared date can't be sent (DTO rejects ''), and next-action should
      // always stay set for the reminder engine — so only send it when present.
      if (form.nextActionDate) payload.nextActionDate = form.nextActionDate;
      await apiClient(`/leads/${lead.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setEditing(false);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save changes');
    } finally {
      setSaving(false);
    }
  }

  const next = nextActionState(lead.nextActionDate);

  return (
    <div className="rounded-xl border border-line bg-surface p-5 lg:col-span-1">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-ink">Details</h2>
        {!editing && (
          <button
            onClick={startEdit}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-rust/40 hover:text-rust"
          >
            <PencilIcon />
            Edit
          </button>
        )}
      </div>

      {editing ? (
        <div className="space-y-3">
          <EditField
            label="Phone"
            type="tel"
            value={form.contactPhone}
            onChange={(v) => setForm((s) => ({ ...s, contactPhone: v }))}
            placeholder="e.g. +91 98765 43210"
          />
          <EditField
            label="Email"
            type="email"
            value={form.contactEmail}
            onChange={(v) => setForm((s) => ({ ...s, contactEmail: v }))}
            placeholder="name@company.com"
          />
          <div>
            <label className="block text-sm">
              <span className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-ink-faint">
                Source
              </span>
              <select
                className="input"
                value={form.sourcePreset}
                onChange={(e) => setForm((s) => ({ ...s, sourcePreset: e.target.value }))}
              >
                <option value="">Select a source…</option>
                {SOURCE_OPTIONS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
                <option value="OTHER">Other…</option>
              </select>
            </label>
            {form.sourcePreset === 'OTHER' && (
              <input
                className="input mt-2"
                value={form.sourceCustom}
                onChange={(e) => setForm((s) => ({ ...s, sourceCustom: e.target.value }))}
                placeholder="Type the source"
              />
            )}
          </div>

          <div>
            <span className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-ink-faint">
              Track
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {TRACK_OPTIONS.map(({ value, label }) => {
                const active = form.track === value;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => changeTrack(value)}
                    className={`rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors ${
                      value === 'BOTH' ? 'col-span-2 ' : ''
                    }${
                      active
                        ? 'border border-rust/40 bg-rust-light/40 text-rust-dark'
                        : 'border border-line bg-surface text-ink-soft hover:border-line-strong'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-ink-faint">
              Services
            </span>
            <div className="flex flex-wrap gap-1.5">
              {servicesForTrack(form.track).map((s) => {
                const active = form.services.includes(s.key);
                return (
                  <button
                    key={s.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleService(s.key)}
                    className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'border-moss/50 bg-moss-bg text-moss'
                        : 'border-line bg-surface text-ink-soft hover:border-moss/40'
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block text-sm">
            <span className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-ink-faint">
              Next action
            </span>
            <input
              type="date"
              className="input"
              value={form.nextActionDate}
              onChange={(e) => setForm((s) => ({ ...s, nextActionDate: e.target.value }))}
            />
          </label>
          <div>
            <span className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-ink-faint">
              Temperature
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {(['HOT', 'WARM', 'COLD'] as const).map((t) => {
                const active = form.temperature === t;
                return (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setForm((s) => ({ ...s, temperature: t }))}
                    className={`rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? TEMP_COLOR[t]
                        : 'border border-line bg-surface text-ink-soft hover:border-line-strong'
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </div>
          <label className="block text-sm">
            <span className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-ink-faint">
              Requirement
            </span>
            <textarea
              className="input"
              rows={3}
              value={form.requirementNote}
              onChange={(e) => setForm((s) => ({ ...s, requirementNote: e.target.value }))}
              placeholder="What does this lead need?"
            />
          </label>

          {error && <p className="text-sm text-brick">{error}</p>}

          <div className="flex justify-end gap-2 pt-1">
            <button
              onClick={() => setEditing(false)}
              disabled={saving}
              className="rounded-lg px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-surface-sunken disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              onClick={save}
              disabled={saving}
              className="rounded-lg bg-rust px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-rust-dark disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="space-y-4">
            <ViewField icon={<PhoneIcon />} label="Phone" value={lead.contactPhone} />
            <ViewField icon={<MailIcon />} label="Email" value={lead.contactEmail} />
            <ViewField icon={<TagIcon />} label="Source" value={lead.source} />
          </div>

          {(lead.contactPhone || lead.contactEmail) && (
            <ContactActions phone={lead.contactPhone} email={lead.contactEmail} />
          )}

          {lead.services && lead.services.length > 0 && (
            <div>
              <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-ink-faint">
                Services
              </p>
              <div className="flex flex-wrap gap-1.5">
                {lead.services.map((k) => (
                  <span key={k} className="pill border border-line bg-surface-sunken text-ink-soft">
                    {serviceLabel(k)}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div>
            <div
              className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 ${
                next ? NEXT_TILE[next.tone] : 'border-dashed border-line bg-surface-sunken/40'
              }`}
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface/70 ${
                  next ? NEXT_ICON[next.tone] : 'text-ink-faint'
                }`}
              >
                <CalendarIcon />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-medium uppercase tracking-wide text-ink-faint">
                  Next action
                </p>
                <p className="text-sm font-semibold text-ink">
                  {lead.nextActionDate ? fmt(lead.nextActionDate) : 'Not scheduled'}
                </p>
                {reminder && (
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-ink-faint">
                    <span className="h-1.5 w-1.5 rounded-full bg-gold" />
                    In your reminders
                  </p>
                )}
              </div>
              {next && <span className={`pill ${NEXT_PILL[next.tone]}`}>{next.label}</span>}
              <button
                onClick={() => setScheduling((s) => !s)}
                aria-label="Reschedule next action"
                aria-expanded={scheduling}
                className="rounded-md p-1.5 text-ink-soft transition-colors hover:bg-surface/80 hover:text-rust"
              >
                <ChevronIcon open={scheduling} />
              </button>
            </div>

            {scheduling && (
              <div className="mt-2 rounded-lg border border-line bg-surface-sunken/40 p-2.5">
                <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-ink-faint">
                  Reschedule to
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: 'Tomorrow', days: 1 },
                    { label: 'In 3 days', days: 3 },
                    { label: 'Next week', days: 7 },
                  ].map((p) => (
                    <button
                      key={p.days}
                      type="button"
                      disabled={savingNext}
                      onClick={() => schedule(presetDate(p.days))}
                      className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-rust/40 hover:text-rust disabled:opacity-60"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <label className="mt-2 flex items-center gap-2 text-xs text-ink-soft">
                  <span className="shrink-0">Or pick a date</span>
                  <input
                    type="date"
                    disabled={savingNext}
                    onChange={(e) => e.target.value && schedule(e.target.value)}
                    className="input"
                    style={{ maxWidth: '11rem' }}
                  />
                </label>
                {savingNext && <p className="mt-1.5 text-xs text-ink-faint">Saving…</p>}
                {error && <p className="mt-1.5 text-xs text-brick">{error}</p>}
              </div>
            )}
          </div>

          {lead.status === 'LOST' && lead.lostReason && (
            <div>
              <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-ink-faint">
                Lost reason
              </p>
              <p className="rounded-lg border-l-2 border-brick/50 bg-brick-bg/40 px-3 py-2 text-sm text-brick">
                {lead.lostReason}
              </p>
            </div>
          )}

          {lead.requirementNote && (
            <div>
              <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-ink-faint">
                Requirement
              </p>
              <p className="rounded-lg border-l-2 border-rust/40 bg-surface-sunken/60 px-3 py-2 text-sm text-ink-soft">
                {lead.requirementNote}
              </p>
            </div>
          )}

          <p className="border-t border-line pt-3 text-xs text-ink-faint">
            Created {fmt(lead.createdAt)}
          </p>
        </div>
      )}
    </div>
  );
}

function ViewField({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value?: string | null;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-sunken text-ink-soft">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium uppercase tracking-wide text-ink-faint">{label}</p>
        <div className="mt-0.5 break-words text-sm font-medium text-ink">
          {value ? value : <span className="font-normal text-ink-faint">Not set</span>}
        </div>
      </div>
    </div>
  );
}

function EditField({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
}) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-ink-faint">
        {label}
      </span>
      <input
        type={type}
        className="input"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

function PencilIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.362 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.338 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </svg>
  );
}

function TagIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.59 13.41 13.42 20.6a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82Z" />
      <circle cx="7" cy="7" r="1.4" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  );
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`transition-transform ${open ? 'rotate-180' : ''}`}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function ChatIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8z" />
    </svg>
  );
}

function CheckSquareIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 11l3 3L22 4" />
      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m2 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
    </svg>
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

// ── Reminders ─────────────────────────────────────────────────────────────
// Typed, hand-scheduled reminders on a lead (multiple, unlike the single
// next-action date). Each has an intent (call/message/meeting/…), a due date,
// an optional time, and its own done/delete. Backed by /reminders (POST/GET/
// DELETE) + /reminders/:id/done.

const REMINDER_META: Record<ReminderType, { label: string; pill: string; tile: string }> = {
  CALL: { label: 'Call', pill: 'bg-moss-bg text-moss', tile: 'bg-moss-bg text-moss' },
  MESSAGE: { label: 'Message', pill: 'bg-teal-bg text-teal', tile: 'bg-teal-bg text-teal' },
  MEETING: { label: 'Meeting', pill: 'bg-gold-bg text-gold', tile: 'bg-gold-bg text-gold' },
  EMAIL: { label: 'Email', pill: 'bg-stone-bg text-stone', tile: 'bg-stone-bg text-stone' },
  TASK: { label: 'Task', pill: 'bg-plum-bg text-plum', tile: 'bg-plum-bg text-plum' },
};
const REMINDER_TYPES = Object.keys(REMINDER_META) as ReminderType[];

function ReminderTypeIcon({ type }: { type: ReminderType }) {
  switch (type) {
    case 'CALL':
      return <PhoneIcon />;
    case 'MESSAGE':
      return <ChatIcon />;
    case 'MEETING':
      return <CalendarIcon />;
    case 'EMAIL':
      return <MailIcon />;
    case 'TASK':
      return <CheckSquareIcon />;
  }
}

/** Due date, plus time when the reminder carries one. */
function fmtReminderDue(r: LeadReminder): string {
  if (r.dueAt) {
    return new Date(r.dueAt).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return fmt(r.dueDate);
}

function RemindersCard({ leadId }: { leadId: string }) {
  const [items, setItems] = useState<LeadReminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setItems(await apiClient<LeadReminder[]>(`/reminders?leadId=${leadId}`));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load reminders');
    } finally {
      setLoading(false);
    }
  }, [leadId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function markDone(id: string) {
    setBusyId(id);
    try {
      await apiClient(`/reminders/${id}/done`, { method: 'PATCH' });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update reminder');
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id: string) {
    setBusyId(id);
    try {
      await apiClient(`/reminders/${id}`, { method: 'DELETE' });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to delete reminder');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mb-6 rounded-xl border border-line bg-surface p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-ink">
          Reminders{items.length ? ` (${items.length})` : ''}
        </h2>
        {!adding && (
          <button
            onClick={() => {
              setError(null);
              setAdding(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-rust/40 hover:text-rust"
          >
            <PlusIcon />
            Add reminder
          </button>
        )}
      </div>

      {adding && (
        <AddReminder
          leadId={leadId}
          onClose={() => setAdding(false)}
          onAdded={() => {
            setAdding(false);
            void load();
          }}
        />
      )}

      {error && <p className="mb-2 text-sm text-brick">{error}</p>}

      {loading ? (
        <p className="text-sm text-ink-faint">Loading…</p>
      ) : items.length === 0 && !adding ? (
        <p className="text-sm text-ink-faint">
          No reminders scheduled. Add call, message, or meeting nudges for this lead.
        </p>
      ) : (
        <ol className="space-y-2">
          {items.map((r) => {
            const meta = REMINDER_META[r.type];
            const due = nextActionState(r.dueAt ?? r.dueDate);
            return (
              <li
                key={r.id}
                className="flex items-center gap-3 rounded-lg border border-line bg-surface-sunken/30 px-3 py-2.5"
              >
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${meta.tile}`}>
                  <ReminderTypeIcon type={r.type} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">
                    {r.title?.trim() || meta.label}
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-ink-faint">
                    <span>{fmtReminderDue(r)}</span>
                    {due && <span className={`pill ${NEXT_PILL[due.tone]}`}>{due.label}</span>}
                  </p>
                  {r.note && <p className="mt-1 text-xs text-ink-soft">{r.note}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    onClick={() => markDone(r.id)}
                    disabled={busyId === r.id}
                    aria-label="Mark done"
                    title="Mark done"
                    className="rounded-md p-1.5 text-ink-soft transition-colors hover:bg-moss-bg hover:text-moss disabled:opacity-50"
                  >
                    <CheckIcon />
                  </button>
                  <button
                    onClick={() => remove(r.id)}
                    disabled={busyId === r.id}
                    aria-label="Delete reminder"
                    title="Delete"
                    className="rounded-md p-1.5 text-ink-soft transition-colors hover:bg-brick-bg hover:text-brick disabled:opacity-50"
                  >
                    <TrashIcon />
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

function AddReminder({
  leadId,
  onClose,
  onAdded,
}: {
  leadId: string;
  onClose: () => void;
  onAdded: () => void;
}) {
  const [type, setType] = useState<ReminderType>('CALL');
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState(presetDate(1));
  const [dueTime, setDueTime] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!dueDate) {
      setError('Pick a due date');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload: Record<string, string> = { leadId, type, dueDate };
      if (title.trim()) payload.title = title.trim();
      if (note.trim()) payload.note = note.trim();
      // Combine the picked date + time into a precise timestamp when a time is set.
      if (dueTime) payload.dueAt = new Date(`${dueDate}T${dueTime}`).toISOString();
      await apiClient('/reminders', { method: 'POST', body: JSON.stringify(payload) });
      onAdded();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to add reminder');
      setSaving(false);
    }
  }

  return (
    <div className="mb-3 rounded-lg border border-line bg-surface-sunken/40 p-3">
      <div className="mb-2 flex flex-wrap gap-1.5">
        {REMINDER_TYPES.map((t) => {
          const active = type === t;
          return (
            <button
              key={t}
              type="button"
              aria-pressed={active}
              onClick={() => setType(t)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? REMINDER_META[t].pill
                  : 'border border-line bg-surface text-ink-soft hover:border-line-strong'
              }`}
            >
              {REMINDER_META[t].label}
            </button>
          );
        })}
      </div>
      <input
        className="input mb-2"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder={`e.g. ${REMINDER_META[type].label} about proposal`}
      />
      <div className="mb-2 grid grid-cols-2 gap-2">
        <label className="text-xs text-ink-soft">
          <span className="mb-1 block font-medium">Date</span>
          <input
            type="date"
            className="input"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </label>
        <label className="text-xs text-ink-soft">
          <span className="mb-1 block font-medium">Time (optional)</span>
          <input
            type="time"
            className="input"
            value={dueTime}
            onChange={(e) => setDueTime(e.target.value)}
          />
        </label>
      </div>
      <textarea
        className="input"
        rows={2}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Note (optional)"
      />
      {error && <p className="mt-2 text-sm text-brick">{error}</p>}
      <div className="mt-2 flex justify-end gap-2">
        <button
          onClick={onClose}
          disabled={saving}
          className="rounded-lg px-3 py-1.5 text-sm text-ink-soft transition-colors hover:bg-surface disabled:opacity-60"
        >
          Cancel
        </button>
        <button
          onClick={save}
          disabled={saving}
          className="rounded-lg bg-rust px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-rust-dark disabled:opacity-60"
        >
          {saving ? 'Saving…' : 'Add reminder'}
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
