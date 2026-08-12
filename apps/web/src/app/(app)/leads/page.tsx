'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiClient, apiUpload } from '@/lib/api-client';
import { Skeleton } from '@/components/skeleton';
import { Modal } from '@/components/modal';
import { PageHeader } from '@/components/page-header';
import {
  CALL_OUTCOMES,
  LEAD_STATUSES,
  servicesForTrack,
  SOURCE_OPTIONS,
  STATUS_COLOR,
  TEMP_COLOR,
  TRACK_OPTIONS,
  trackLabel,
  type Lead,
  type LeadStats,
  type LeadStatus,
  type LeadTemperature,
  type LeadTrack,
  type UserRef,
} from '@/lib/types';
import { DateRangeFilter, type DateRange } from '@/components/date-range-filter';
import { ContactActions } from '@/components/contact-actions';
import { EmptyState } from '@/components/empty-state';
import { useMe } from '@/lib/use-me';
import { dateInput } from '@/lib/dates';

/** Next-action scopes the API understands (`due` query param). */
type DueFilter = 'ALL' | 'today' | 'overdue' | 'none';

/** Which timestamp the date column shows and filters on. */
type DateField = 'created' | 'updated';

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
  const [dateRange, setDateRange] = useState<DateRange>({});
  const [dateField, setDateField] = useState<DateField>('created');
  const [search, setSearch] = useState('');
  // What actually goes to the API. Typing updates `search` immediately for the
  // input, and this catches up once the user pauses — otherwise every keystroke
  // was a full round trip against a cold-starting API.
  const [searchQuery, setSearchQuery] = useState('');
  // Next-action filter. The API treats `due` as its own scope (it forces the
  // active statuses), so this and `status` are mutually exclusive by design —
  // the setters below keep them from contradicting each other.
  const [due, setDue] = useState<DueFilter>('ALL');
  const [ownerId, setOwnerId] = useState<string | 'ALL'>('ALL');
  const [owners, setOwners] = useState<UserRef[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [logFor, setLogFor] = useState<Lead | null>(null);
  const [stats, setStats] = useState<LeadStats | null>(null);
  const me = useMe();
  const canFilterOwner = me?.role === 'ADMIN' || me?.role === 'LEAD_MANAGER';

  function pickStatus(next: LeadStatus | 'ALL') {
    setStatus(next);
    if (next !== 'ALL') setDue('ALL');
  }

  function pickDue(next: DueFilter) {
    setDue(next);
    if (next !== 'ALL') setStatus('ALL');
  }

  const filtersActive =
    status !== 'ALL' ||
    track !== 'ALL' ||
    temperature !== 'ALL' ||
    due !== 'ALL' ||
    ownerId !== 'ALL' ||
    Boolean(dateRange.from || dateRange.to) ||
    search.trim() !== '';

  function clearFilters() {
    setStatus('ALL');
    setTrack('ALL');
    setTemperature('ALL');
    setDue('ALL');
    setOwnerId('ALL');
    setDateRange({});
    setSearch('');
    setSearchQuery('');
  }

  // Responses can land out of order; only the newest request may write state.
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (due !== 'ALL') {
        params.set('due', due);
      } else if (status !== 'ALL') {
        params.set('status', status);
      }
      if (track !== 'ALL') params.set('track', track);
      if (temperature !== 'ALL') params.set('temperature', temperature);
      if (ownerId !== 'ALL') params.set('ownerId', ownerId);
      // One range, pointed at whichever timestamp the column is showing.
      const [fromKey, toKey] =
        dateField === 'created' ? ['createdFrom', 'createdTo'] : ['updatedFrom', 'updatedTo'];
      if (dateRange.from) params.set(fromKey, dateRange.from);
      if (dateRange.to) params.set(toKey, dateRange.to);
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      const qs = params.toString();
      const result = await apiClient<Lead[]>(`/leads${qs ? `?${qs}` : ''}`);
      if (id === requestId.current) setLeads(result);
    } catch (e) {
      if (id === requestId.current) {
        setError(e instanceof Error ? e.message : 'Failed to load leads');
      }
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [status, track, temperature, dateRange, dateField, searchQuery, due, ownerId]);

  useEffect(() => {
    const timer = setTimeout(() => setSearchQuery(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    apiClient<LeadStats>('/leads/stats')
      .then(setStats)
      .catch(() => setStats(null));
  }, []);

  // Only ADMIN/LEAD_MANAGER can filter by owner — everyone else already sees
  // just their own leads, so the column filter would be a no-op for them.
  useEffect(() => {
    if (!canFilterOwner) return;
    apiClient<UserRef[]>('/users')
      .then(setOwners)
      .catch(() => setOwners([]));
  }, [canFilterOwner]);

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
          onClick={() => pickDue(due === 'none' ? 'ALL' : 'none')}
          className={`mb-4 flex w-full items-center gap-2 rounded-lg border px-4 py-3 text-left text-sm transition-colors ${
            due === 'none'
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
            {due === 'none' ? 'Show all' : 'Show them'}
          </span>
        </button>
      )}

      {filtersActive && (
        <div className="mb-3 flex justify-end">
          <button
            onClick={clearFilters}
            className="rounded-full border border-line px-3 py-1 text-xs font-medium text-rust transition-colors hover:bg-surface-sunken"
          >
            Clear filters
          </button>
        </div>
      )}

      {error && (
        <div className="mb-4 rounded-lg bg-brick-bg px-4 py-3 text-sm text-brick">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            {/* Each column carries its own filter, so narrowing the list happens
                where you're already looking instead of in a separate toolbar. */}
            <thead className="bg-surface-sunken text-left align-top text-xs text-ink-soft">
              <tr>
                <th className="px-3 py-3">
                  <HeaderLabel>Name</HeaderLabel>
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Name / email / phone"
                    aria-label="Search leads"
                    className={`w-36 rounded-md border bg-surface px-2 py-1 text-xs font-normal normal-case text-ink placeholder:text-ink-faint focus:border-rust focus:outline-none ${
                      search.trim() ? 'border-rust/50' : 'border-line'
                    }`}
                  />
                </th>
                <th className="px-3 py-3">
                  <HeaderLabel>Contact</HeaderLabel>
                </th>
                <th className="px-3 py-3">
                  <HeaderLabel>Track</HeaderLabel>
                  <HeaderSelect
                    label="Filter by track"
                    value={track}
                    onChange={(v) => setTrack(v as LeadTrack | 'ALL')}
                    options={[
                      { value: 'ALL', label: 'All' },
                      ...TRACK_OPTIONS.map((t) => ({ value: t.value, label: t.short })),
                    ]}
                  />
                </th>
                <th className="px-3 py-3">
                  <HeaderLabel>Status</HeaderLabel>
                  <HeaderSelect
                    label="Filter by status"
                    value={due === 'ALL' ? status : 'ALL'}
                    onChange={(v) => pickStatus(v as LeadStatus | 'ALL')}
                    options={[
                      { value: 'ALL', label: 'All' },
                      ...LEAD_STATUSES.map((s) => ({ value: s, label: s.replace('_', ' ') })),
                    ]}
                  />
                </th>
                <th className="px-3 py-3">
                  <HeaderLabel>Temp</HeaderLabel>
                  <HeaderSelect
                    label="Filter by temperature"
                    value={temperature}
                    onChange={(v) => setTemperature(v as LeadTemperature | 'ALL')}
                    options={[
                      { value: 'ALL', label: 'All' },
                      { value: 'HOT', label: 'Hot' },
                      { value: 'WARM', label: 'Warm' },
                      { value: 'COLD', label: 'Cold' },
                    ]}
                  />
                </th>
                <th className="px-3 py-3">
                  <HeaderLabel>Owner</HeaderLabel>
                  {canFilterOwner && (
                    <HeaderSelect
                      label="Filter by owner"
                      value={ownerId}
                      onChange={setOwnerId}
                      options={[
                        { value: 'ALL', label: 'All' },
                        ...owners.map((o) => ({ value: o.id, label: o.fullName })),
                      ]}
                    />
                  )}
                </th>
                <th className="px-3 py-3">
                  <HeaderLabel>Next action</HeaderLabel>
                  <HeaderSelect
                    label="Filter by next action"
                    value={due}
                    onChange={(v) => pickDue(v as DueFilter)}
                    options={[
                      { value: 'ALL', label: 'Any' },
                      { value: 'today', label: 'Due today' },
                      { value: 'overdue', label: 'Overdue' },
                      { value: 'none', label: 'No next action' },
                    ]}
                  />
                </th>
                <th className="px-3 py-3">
                  {/* The column heading is itself the switch: one date column
                      that answers either "when did this come in" or "when did
                      anyone last touch it", without costing a second column. */}
                  <select
                    aria-label="Show and filter by which date"
                    value={dateField}
                    onChange={(e) => setDateField(e.target.value as DateField)}
                    className="mb-1.5 block cursor-pointer border-0 bg-transparent p-0 text-[11px] font-semibold uppercase tracking-wide text-ink-faint focus:outline-none"
                  >
                    <option value="created">Created</option>
                    <option value="updated">Updated</option>
                  </select>
                  <DateRangeFilter
                    value={dateRange}
                    onChange={setDateRange}
                    label=""
                    selectClassName={`w-full min-w-[5rem] max-w-[9rem] cursor-pointer rounded-md border bg-surface px-2 py-1 text-xs font-normal normal-case transition-colors focus:border-rust focus:outline-none ${
                      dateRange.from || dateRange.to
                        ? 'border-rust/50 text-rust-dark'
                        : 'border-line text-ink-soft hover:border-line-strong'
                    }`}
                  />
                </th>
                <th className="sticky right-0 border-l border-line bg-surface-sunken px-3 py-3">
                  <HeaderLabel>Actions</HeaderLabel>
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="border-t border-line">
                    {Array.from({ length: 9 }).map((__, j) => (
                      <td key={j} className="px-3 py-3">
                        <Skeleton className="h-4 w-full" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : leads.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-0">
                    {/* An empty table after a failed request isn't "no leads". */}
                    {error ? (
                      <EmptyState
                        message="Couldn't load your leads."
                        hint="The list will fill in once the server responds — try reloading."
                      />
                    ) : (
                      <EmptyState
                        message={
                          filtersActive ? 'No leads match these filters.' : 'No leads yet.'
                        }
                        hint={
                          filtersActive
                            ? 'Widen or clear the column filters to see more.'
                            : 'Add your first lead or import an existing list to start tracking your pipeline.'
                        }
                      />
                    )}
                  </td>
                </tr>
              ) : (
                leads.map((lead) => (
                  <tr
                    key={lead.id}
                    onClick={() => router.push(`/leads/${lead.id}`)}
                    className="group cursor-pointer border-t border-line transition-colors hover:bg-surface-sunken"
                  >
                    <td className="max-w-[11rem] truncate px-3 py-3 font-medium text-ink">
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
                    <td className="px-3 py-3">
                      <ContactActions phone={lead.contactPhone} email={lead.contactEmail} />
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-ink-soft">
                      {trackLabel(lead.track)}
                    </td>
                    <td className="px-3 py-3">
                      <span className={`pill whitespace-nowrap ${STATUS_COLOR[lead.status]}`}>
                        {lead.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span className={`pill ${TEMP_COLOR[lead.temperature]}`}>
                        {lead.temperature}
                      </span>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-ink-soft">
                      {lead.owner?.fullName ?? '—'}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap font-mono text-xs text-ink-soft">
                      {fmtDate(lead.nextActionDate)}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap font-mono text-xs text-ink-faint">
                      {fmtDate(dateField === 'created' ? lead.createdAt : lead.updatedAt)}
                    </td>
                    {/* Row click navigates, so the controls stop propagation themselves. */}
                    <td
                      className="sticky right-0 border-l border-line bg-surface px-3 py-3 group-hover:bg-surface-sunken"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center gap-1.5">
                        <RowStatusSelect lead={lead} onChanged={load} onError={setError} />
                        <button
                          onClick={() => setLogFor(lead)}
                          title={`Log a call for ${lead.name}`}
                          className="whitespace-nowrap rounded-lg border border-moss/40 bg-moss-bg px-1.5 py-1 text-[11px] font-semibold text-moss transition-colors hover:bg-moss-bg/60"
                        >
                          Log call
                        </button>
                      </div>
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

      {logFor && (
        <LogCallModal
          lead={logFor}
          onClose={() => setLogFor(null)}
          onLogged={() => {
            setLogFor(null);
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

/**
 * One-tap call logging straight from the list. The full follow-up form on the
 * lead page is too much friction for someone working through 40 numbers, so
 * this asks for the one thing that matters (what happened) and pre-fills the
 * rest: tomorrow's next action, and NEW → CONTACTED once you've actually called.
 */
function LogCallModal({
  lead,
  onClose,
  onLogged,
}: {
  lead: Lead;
  onClose: () => void;
  onLogged: () => void;
}) {
  const [outcome, setOutcome] = useState<string>('');
  const [note, setNote] = useState('');
  const [nextActionDate, setNextActionDate] = useState(dateInput(1));
  const [status, setStatus] = useState<LeadStatus>(
    lead.status === 'NEW' ? 'CONTACTED' : lead.status,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Save is two writes. If the second fails the first is already committed, so
  // remember that and let a retry resume from the status change — otherwise
  // pressing Save again logs the same call twice.
  const followupLogged = useRef(false);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      if (!followupLogged.current) {
        await apiClient('/followups', {
          method: 'POST',
          body: JSON.stringify({
            leadId: lead.id,
            channel: 'CALL',
            ...(outcome ? { outcome } : {}),
            ...(note.trim() ? { note: note.trim() } : {}),
            ...(nextActionDate ? { nextActionDate } : {}),
          }),
        });
        followupLogged.current = true;
      }
      if (status !== lead.status) {
        await apiClient(`/leads/${lead.id}/status`, {
          method: 'PATCH',
          body: JSON.stringify(
            status === 'LOST'
              ? { status, lostReason: note.trim() || outcome || 'Lost on call' }
              : { status },
          ),
        });
      }
      onLogged();
    } catch (e) {
      const reason = e instanceof Error ? e.message : 'Failed to log the call';
      setError(
        followupLogged.current
          ? `Call saved, but the status didn't change: ${reason}. Retry to finish.`
          : reason,
      );
      setSaving(false);
    }
  }

  return (
    <Modal onClose={onClose} className="w-full max-w-md rounded-xl bg-surface p-6 shadow-xl">
      <h2 className="font-display text-lg font-semibold text-ink">Log a call</h2>
      <p className="mt-0.5 text-sm text-ink-soft">{lead.name}</p>

      <div className="mt-4">
        <span className="mb-1.5 block text-sm font-medium text-ink">How did it go?</span>
        <div className="flex flex-wrap gap-1.5">
          {CALL_OUTCOMES.map((o) => {
            const active = outcome === o;
            return (
              <button
                key={o}
                type="button"
                aria-pressed={active}
                onClick={() => setOutcome(active ? '' : o)}
                className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? 'border-moss/50 bg-moss-bg text-moss'
                    : 'border-line bg-surface text-ink-soft hover:border-moss/40'
                }`}
              >
                {o}
              </button>
            );
          })}
        </div>
      </div>

      <label className="mt-4 block text-sm">
        <span className="mb-1 block font-medium text-ink">Note</span>
        <textarea
          className="input"
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="What did they say?"
        />
      </label>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink">Call back on</span>
          <input
            type="date"
            className="input"
            value={nextActionDate}
            onChange={(e) => setNextActionDate(e.target.value)}
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink">Move to</span>
          <select
            className="input"
            value={status}
            onChange={(e) => setStatus(e.target.value as LeadStatus)}
          >
            {/* Converting needs the company details the convert modal collects. */}
            {LEAD_STATUSES.filter((s) => s !== 'CONVERTED').map((s) => (
              <option key={s} value={s}>
                {s.replace('_', ' ')}
              </option>
            ))}
          </select>
        </label>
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
          disabled={saving}
          onClick={save}
          className="rounded-lg bg-rust px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-rust-dark disabled:opacity-60"
        >
          {saving ? 'Saving…' : 'Save call'}
        </button>
      </div>
    </Modal>
  );
}

function HeaderLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
      {children}
    </span>
  );
}

/**
 * Filter control that lives inside a column header. Styled down to near-plain
 * text so eight of them across a header row don't read as a form — a rust
 * border is the only signal, and it only appears once the filter is doing
 * something.
 */
function HeaderSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  const active = value !== 'ALL';
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full min-w-[5rem] max-w-[9rem] cursor-pointer rounded-md border bg-surface px-2 py-1 text-xs font-normal normal-case transition-colors focus:border-rust focus:outline-none ${
        active
          ? 'border-rust/50 text-rust-dark'
          : 'border-line text-ink-soft hover:border-line-strong'
      }`}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

/**
 * Per-row status change, so a telecaller working the list doesn't have to open
 * each lead to move it along. Two statuses can't be set blind from here:
 * CONVERTED needs the company details the convert modal collects, and LOST
 * needs a reason — so one routes to the lead page and the other asks first.
 */
function RowStatusSelect({
  lead,
  onChanged,
  onError,
}: {
  lead: Lead;
  onChanged: () => void;
  onError: (message: string) => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function apply(next: LeadStatus) {
    if (next === lead.status) return;
    if (next === 'CONVERTED') {
      router.push(`/leads/${lead.id}`);
      return;
    }
    let lostReason: string | undefined;
    if (next === 'LOST') {
      const reason = window.prompt(`Why was "${lead.name}" lost?`);
      if (reason === null) return;
      lostReason = reason.trim() || undefined;
    }
    setBusy(true);
    try {
      await apiClient(`/leads/${lead.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify(lostReason ? { status: next, lostReason } : { status: next }),
      });
      onChanged();
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Failed to update status');
    } finally {
      setBusy(false);
    }
  }

  return (
    <select
      aria-label={`Change status for ${lead.name}`}
      value={lead.status}
      disabled={busy}
      onChange={(e) => void apply(e.target.value as LeadStatus)}
      className="input !w-auto !px-2 !py-1 text-xs disabled:opacity-60"
    >
      {LEAD_STATUSES.map((s) => (
        <option key={s} value={s}>
          {s.replace('_', ' ')}
        </option>
      ))}
    </select>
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
          <code>track</code> (TECH, DIGITAL_MARKETING or BOTH).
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
              {TRACK_OPTIONS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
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

