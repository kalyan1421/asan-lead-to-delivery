'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiClient, apiUpload } from '@/lib/api-client';
import { Skeleton } from '@/components/skeleton';
import { Modal } from '@/components/modal';
import { PageHeader } from '@/components/page-header';
import {
  LEAD_STATUSES,
  servicesForTrack,
  SOURCE_OPTIONS,
  STATUS_COLOR,
  TEMP_COLOR,
  type Lead,
  type LeadStats,
  type LeadStatus,
  type LeadTemperature,
  type LeadTrack,
} from '@/lib/types';
import { DateRangeFilter, type DateRange } from '@/components/date-range-filter';
import { ContactActions } from '@/components/contact-actions';
import { EmptyState } from '@/components/empty-state';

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
  sourcePreset: '',
  sourceCustom: '',
  nextActionDate: '',
  requirementNote: '',
  services: [] as string[],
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
  const [importOpen, setImportOpen] = useState(false);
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
      <PageHeader
        title="Leads"
        subtitle={`${leads.length} shown`}
        actions={
          <>
            <Link
              href="/leads/board"
              className="rounded-lg border border-line px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-surface-sunken"
            >
              Board view
            </Link>
            <button
              onClick={() => setImportOpen(true)}
              className="rounded-lg border border-line px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-surface-sunken"
            >
              Import
            </button>
            <button
              onClick={() => setModalOpen(true)}
              className="rounded-lg bg-rust px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-rust-dark"
            >
              + New Lead
            </button>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {statCards.map((c) => (
          <div key={c.label} className="rounded-xl border border-line bg-surface px-4 py-3">
            <p className="text-xs text-ink-soft">{c.label}</p>
            <p className={`mt-0.5 font-display text-2xl font-semibold ${c.tone}`}>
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
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name / email / phone"
          className="input ml-auto w-64 !py-1.5"
        />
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
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="border-t border-line">
                    {Array.from({ length: 7 }).map((__, j) => (
                      <td key={j} className="px-4 py-3">
                        <Skeleton className="h-4 w-full" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : leads.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-0">
                    <EmptyState
                      message="No leads yet."
                      hint="Add your first lead or import an existing list to start tracking your pipeline."
                    />
                  </td>
                </tr>
              ) : (
                leads.map((lead) => (
                  <tr
                    key={lead.id}
                    onClick={() => router.push(`/leads/${lead.id}`)}
                    className="cursor-pointer border-t border-line transition-colors hover:bg-surface-sunken/60"
                  >
                    <td className="px-4 py-3 font-medium text-ink whitespace-nowrap">
                      {/* Anchors the row for keyboard/screen-reader users — the
                          row's onClick still handles mouse clicks anywhere. */}
                      <Link
                        href={`/leads/${lead.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="text-ink hover:text-rust"
                      >
                        {lead.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <ContactActions phone={lead.contactPhone} email={lead.contactEmail} />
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

      {importOpen && (
        <ImportLeadsModal
          onClose={() => setImportOpen(false)}
          onImported={() => {
            void load();
          }}
        />
      )}
    </div>
  );
}

const IMPORT_TEMPLATE_CSV =
  'name,track,contactPhone,contactEmail,source,temperature,nextActionDate,requirementNote\n' +
  'Acme Traders,TECH,+91 98765 43210,acme@example.com,Referral,WARM,2026-08-01,Needs a booking site\n';

function downloadImportTemplate() {
  const blob = new Blob([IMPORT_TEMPLATE_CSV], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'leads-import-template.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function ImportLeadsModal({
  onClose,
  onImported,
}: {
  onClose: () => void;
  onImported: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ imported: number; failed: { row: number; error: string }[] } | null>(
    null,
  );

  async function upload() {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await apiUpload<{ imported: number; failed: { row: number; error: string }[] }>(
        '/leads/import',
        form,
      );
      setResult(res);
      if (res.imported > 0) onImported();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Import failed');
    } finally {
      setUploading(false);
    }
  }

  return (
    <Modal onClose={onClose} className="w-full max-w-md rounded-xl bg-surface p-6 shadow-xl">
        <h2 className="mb-4 font-display text-lg font-semibold text-ink">Import leads</h2>
        <p className="mb-3 text-sm text-ink-soft">
          Upload a .csv or .xlsx with a header row. Required columns: <code>name</code>,{' '}
          <code>track</code> (TECH or DIGITAL_MARKETING).
        </p>
        <button
          onClick={downloadImportTemplate}
          className="mb-4 text-xs font-medium text-rust hover:underline"
        >
          Download template
        </button>

        <input
          type="file"
          accept=".csv,.xlsx"
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            setResult(null);
          }}
          className="input"
        />

        {error && <p className="mt-3 text-sm text-brick">{error}</p>}

        {result && (
          <div className="mt-4 rounded-lg bg-surface-sunken p-3 text-sm">
            <p className="font-medium text-moss">{result.imported} lead(s) imported</p>
            {result.failed.length > 0 && (
              <div className="mt-2">
                <p className="text-xs font-medium text-brick">{result.failed.length} row(s) failed:</p>
                <ul className="mt-1 space-y-0.5 text-xs text-ink-soft">
                  {result.failed.map((f) => (
                    <li key={f.row}>
                      Row {f.row}: {f.error}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="rounded-lg px-3 py-2 text-sm text-ink-soft hover:bg-surface-sunken"
          >
            Close
          </button>
          <button
            disabled={!file || uploading}
            onClick={upload}
            className="rounded-lg bg-rust px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-rust-dark disabled:opacity-60"
          >
            {uploading ? 'Importing…' : 'Import'}
          </button>
        </div>
    </Modal>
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

  function changeTrack(t: string) {
    const valid = new Set(servicesForTrack(t as LeadTrack).map((s) => s.key));
    setForm((f) => ({ ...f, track: t, services: f.services.filter((k) => valid.has(k)) }));
  }

  function toggleService(key: string) {
    setForm((f) => ({
      ...f,
      services: f.services.includes(key)
        ? f.services.filter((k) => k !== key)
        : [...f.services, key],
    }));
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const source =
        form.sourcePreset === 'OTHER' ? form.sourceCustom.trim() : form.sourcePreset;
      const payload: Record<string, unknown> = { name: form.name, track: form.track };
      for (const k of [
        'temperature',
        'contactPhone',
        'contactEmail',
        'nextActionDate',
        'requirementNote',
      ] as const) {
        if (form[k].trim()) payload[k] = form[k].trim();
      }
      if (source) payload.source = source;
      if (form.services.length) payload.services = form.services;
      await apiClient('/leads', { method: 'POST', body: JSON.stringify(payload) });
      onCreated();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create lead');
      setSaving(false);
    }
  }

  return (
    <Modal onClose={onClose} className="w-full max-w-lg rounded-xl bg-surface p-6 shadow-xl">
        <h2 className="mb-4 font-display text-lg font-semibold text-ink">New Lead</h2>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Name *" className="col-span-2">
            <input className="input" value={form.name} onChange={set('name')} />
          </Field>
          <Field label="Track *">
            <select
              className="input"
              value={form.track}
              onChange={(e) => changeTrack(e.target.value)}
            >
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
          <div>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink">Source</span>
              <select
                className="input"
                value={form.sourcePreset}
                onChange={(e) => setForm((f) => ({ ...f, sourcePreset: e.target.value }))}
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
                onChange={(e) => setForm((f) => ({ ...f, sourceCustom: e.target.value }))}
                placeholder="Type the source"
              />
            )}
          </div>
          <div className="col-span-2">
            <span className="mb-1 block text-sm font-medium text-ink">Services</span>
            <div className="flex flex-wrap gap-1.5">
              {servicesForTrack(form.track as LeadTrack).map((s) => {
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
    </Modal>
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

