'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import {
  LEAD_STATUSES,
  STATUS_COLOR,
  TEMP_COLOR,
  type Lead,
  type LeadStats,
  type LeadStatus,
  type LeadTemperature,
  type LeadTrack,
} from '@/lib/types';
import { DateRangeFilter, type DateRange } from '@/components/date-range-filter';

function fmtDate(d?: string | null): string {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

const EMPTY_FORM = {
  name: '',
  track: 'TECH',
  temperature: 'WARM',
  contactPhone: '',
  contactEmail: '',
  source: '',
  nextActionDate: '',
  requirementNote: '',
};

export default function LeadsPage() {
  const router = useRouter();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<LeadStatus | 'ALL'>('ALL');
  const [track, setTrack] = useState<LeadTrack | 'ALL'>('ALL');
  const [temperature, setTemperature] = useState<LeadTemperature | 'ALL'>('ALL');
  const [created, setCreated] = useState<DateRange>({});
  const [search, setSearch] = useState('');
  const [noActionOnly, setNoActionOnly] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [stats, setStats] = useState<LeadStats | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (noActionOnly) {
        params.set('due', 'none');
      } else if (status !== 'ALL') {
        params.set('status', status);
      }
      if (track !== 'ALL') params.set('track', track);
      if (temperature !== 'ALL') params.set('temperature', temperature);
      if (created.from) params.set('createdFrom', created.from);
      if (created.to) params.set('createdTo', created.to);
      if (search.trim()) params.set('search', search.trim());
      const qs = params.toString();
      setLeads(await apiClient<Lead[]>(`/leads${qs ? `?${qs}` : ''}`));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load leads');
    } finally {
      setLoading(false);
    }
  }, [status, track, temperature, created, search, noActionOnly]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    apiClient<LeadStats>('/leads/stats')
      .then(setStats)
      .catch(() => setStats(null));
  }, []);

  const statCards = [
    { label: 'Due today', value: stats?.dueToday, tone: 'text-teal' },
    { label: 'Overdue', value: stats?.overdue, tone: 'text-brick' },
    { label: 'New this week', value: stats?.newThisWeek, tone: 'text-ink' },
    { label: 'Converted (30d)', value: stats?.converted30d, tone: 'text-moss' },
  ];

  return (
    <div className="px-8 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Leads</h1>
          <p className="text-sm text-ink-soft">{leads.length} shown</p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/leads/board"
            className="rounded-lg border border-line px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-surface-sunken"
          >
            Board view
          </Link>
          <button
            onClick={() => setModalOpen(true)}
            className="rounded-lg bg-rust px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-rust-dark"
          >
            + New Lead
          </button>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {statCards.map((c) => (
          <div key={c.label} className="rounded-xl border border-line bg-surface p-4">
            <p className="text-xs text-ink-soft">{c.label}</p>
            <p className={`mt-1 font-display text-2xl font-semibold ${c.tone}`}>
              {c.value ?? '—'}
            </p>
          </div>
        ))}
      </div>

      {stats && stats.noNextAction > 0 && (
        <button
          onClick={() => setNoActionOnly((v) => !v)}
          className={`mb-4 flex w-full items-center gap-2 rounded-lg border px-4 py-3 text-left text-sm transition-colors ${
            noActionOnly
              ? 'border-brick bg-brick-bg text-brick'
              : 'border-gold/40 bg-gold-bg text-ink-soft hover:bg-gold-bg/70'
          }`}
        >
          <span className="font-semibold text-brick">{stats.noNextAction}</span>
          <span>
            active {stats.noNextAction === 1 ? 'lead has' : 'leads have'} no next action — they
            won&apos;t trigger reminders.
          </span>
          <span className="ml-auto font-medium underline">
            {noActionOnly ? 'Show all' : 'Show them'}
          </span>
        </button>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(['ALL', ...LEAD_STATUSES] as const).map((s) => (
          <button
            key={s}
            onClick={() => {
              setNoActionOnly(false);
              setStatus(s);
            }}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              !noActionOnly && status === s
                ? 'bg-ink text-paper'
                : 'bg-surface-sunken text-ink-soft hover:bg-line'
            }`}
          >
            {s === 'ALL' ? 'All' : s.replace('_', ' ')}
          </button>
        ))}
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name / email / phone"
          className="input ml-auto w-64 !py-1.5"
        />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select
          className="input !w-auto !py-1.5 text-xs"
          value={track}
          onChange={(e) => setTrack(e.target.value as LeadTrack | 'ALL')}
        >
          <option value="ALL">All tracks</option>
          <option value="TECH">Tech</option>
          <option value="DIGITAL_MARKETING">Digital Marketing</option>
        </select>
        <select
          className="input !w-auto !py-1.5 text-xs"
          value={temperature}
          onChange={(e) => setTemperature(e.target.value as LeadTemperature | 'ALL')}
        >
          <option value="ALL">All temps</option>
          <option value="HOT">Hot</option>
          <option value="WARM">Warm</option>
          <option value="COLD">Cold</option>
        </select>
        <DateRangeFilter value={created} onChange={setCreated} />
        {(track !== 'ALL' || temperature !== 'ALL' || created.from || created.to) && (
          <button
            onClick={() => {
              setTrack('ALL');
              setTemperature('ALL');
              setCreated({});
            }}
            className="text-xs font-medium text-rust hover:underline"
          >
            Clear
          </button>
        )}
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-brick-bg px-4 py-3 text-sm text-brick">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-surface-sunken text-left text-xs uppercase tracking-wide text-ink-soft">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Track</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Temp</th>
                <th className="px-4 py-3">Owner</th>
                <th className="px-4 py-3">Next action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-ink-faint">
                    Loading…
                  </td>
                </tr>
              ) : leads.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-ink-faint">
                    No leads yet.
                  </td>
                </tr>
              ) : (
                leads.map((lead) => (
                  <tr
                    key={lead.id}
                    onClick={() => router.push(`/leads/${lead.id}`)}
                    className="cursor-pointer border-t border-line transition-colors hover:bg-surface-sunken/60"
                  >
                    <td className="px-4 py-3 font-medium text-ink whitespace-nowrap">{lead.name}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {lead.contactPhone && (
                          <a
                            href={`tel:${lead.contactPhone}`}
                            onClick={(e) => e.stopPropagation()}
                            title={lead.contactPhone}
                            className="rounded-lg border border-line p-1.5 text-ink-soft transition-colors hover:border-rust/40 hover:text-rust"
                          >
                            <PhoneIcon />
                          </a>
                        )}
                        {lead.contactEmail && (
                          <a
                            href={`mailto:${lead.contactEmail}`}
                            onClick={(e) => e.stopPropagation()}
                            title={lead.contactEmail}
                            className="rounded-lg border border-line p-1.5 text-ink-soft transition-colors hover:border-rust/40 hover:text-rust"
                          >
                            <MailIcon />
                          </a>
                        )}
                        {!lead.contactPhone && !lead.contactEmail && (
                          <span className="text-ink-faint">—</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-ink-soft">
                      {lead.track === 'TECH' ? 'Tech' : 'Digital Mktg'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`pill whitespace-nowrap ${STATUS_COLOR[lead.status]}`}>
                        {lead.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`pill ${TEMP_COLOR[lead.temperature]}`}>
                        {lead.temperature}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-ink-soft">
                      {lead.owner?.fullName ?? '—'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-mono text-xs text-ink-soft">
                      {fmtDate(lead.nextActionDate)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <NewLeadModal
          onClose={() => setModalOpen(false)}
          onCreated={() => {
            setModalOpen(false);
            void load();
          }}
        />
      )}
    </div>
  );
}

function NewLeadModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: () => void;
}) {
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (field: keyof typeof EMPTY_FORM) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const payload: Record<string, string> = { name: form.name, track: form.track };
      for (const k of [
        'temperature',
        'contactPhone',
        'contactEmail',
        'source',
        'nextActionDate',
        'requirementNote',
      ] as const) {
        if (form[k].trim()) payload[k] = form[k].trim();
      }
      await apiClient('/leads', { method: 'POST', body: JSON.stringify(payload) });
      onCreated();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create lead');
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 px-4">
      <div className="w-full max-w-lg rounded-xl bg-surface p-6 shadow-xl">
        <h2 className="mb-4 font-display text-lg font-semibold text-ink">New Lead</h2>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Name *" className="col-span-2">
            <input className="input" value={form.name} onChange={set('name')} />
          </Field>
          <Field label="Track *">
            <select className="input" value={form.track} onChange={set('track')}>
              <option value="TECH">Tech</option>
              <option value="DIGITAL_MARKETING">Digital Marketing</option>
            </select>
          </Field>
          <Field label="Temperature">
            <select className="input" value={form.temperature} onChange={set('temperature')}>
              <option value="HOT">Hot</option>
              <option value="WARM">Warm</option>
              <option value="COLD">Cold</option>
            </select>
          </Field>
          <Field label="Phone">
            <input className="input" value={form.contactPhone} onChange={set('contactPhone')} />
          </Field>
          <Field label="Email">
            <input className="input" value={form.contactEmail} onChange={set('contactEmail')} />
          </Field>
          <Field label="Source">
            <input className="input" value={form.source} onChange={set('source')} />
          </Field>
          <Field label="Next action date *">
            <input
              type="date"
              className="input"
              value={form.nextActionDate}
              onChange={set('nextActionDate')}
            />
          </Field>
          <Field label="Requirement note" className="col-span-2">
            <textarea
              className="input"
              rows={3}
              value={form.requirementNote}
              onChange={set('requirementNote')}
            />
          </Field>
        </div>

        {error && <p className="mt-3 text-sm text-brick">{error}</p>}

        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="rounded-lg px-3 py-2 text-sm text-ink-soft hover:bg-surface-sunken"
          >
            Cancel
          </button>
          <button
            disabled={saving || !form.name.trim() || !form.nextActionDate}
            onClick={save}
            title={!form.nextActionDate ? 'Set a next action date so the lead triggers reminders' : undefined}
            className="rounded-lg bg-rust px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-rust-dark disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Create'}
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`block text-sm ${className ?? ''}`}>
      <span className="mb-1 block font-medium text-ink">{label}</span>
      {children}
    </label>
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
