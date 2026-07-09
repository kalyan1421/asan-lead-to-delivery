'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiClient } from '@/lib/api-client';
import { Skeleton } from '@/components/skeleton';
import {
  DELIVERY_STATUSES,
  DM_SERVICES,
  type Deal,
  type DmEngagement,
  type Milestone,
  type SocialAccount,
  type TechProject,
} from '@/lib/types';

export function DeliveryPanel({ deal }: { deal: Deal }) {
  return deal.type === 'TECH' ? (
    <TechPanel deal={deal} />
  ) : (
    <DmPanel deal={deal} />
  );
}

// ── Tech delivery ─────────────────────────────────────────────────
function TechPanel({ deal }: { deal: Deal }) {
  const [tp, setTp] = useState<TechProject | null | undefined>(undefined);
  const [stackInput, setStackInput] = useState('');
  const [newMilestone, setNewMilestone] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const found = await apiClient<TechProject | null>(`/tech-projects/by-deal/${deal.id}`);
    setTp(found);
    if (found) setStackInput(found.stack.join(', '));
  }, [deal.id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function start() {
    setErr(null);
    try {
      await apiClient('/tech-projects', {
        method: 'POST',
        body: JSON.stringify({ dealId: deal.id }),
      });
      void load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not start delivery');
    }
  }

  async function patch(body: Record<string, unknown>) {
    if (!tp) return;
    const updated = await apiClient<TechProject>(`/tech-projects/${tp.id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
    setTp(updated);
  }

  if (tp === undefined) return <Skeleton className="h-20 w-full" />;
  if (tp === null)
    return (
      <div className="space-y-1">
        <button
          onClick={start}
          className="rounded-lg bg-ink px-3 py-1.5 text-xs font-medium text-paper transition-colors hover:bg-ink/85"
        >
          Start tech delivery
        </button>
        {err && <p className="text-xs text-brick">{err}</p>}
      </div>
    );

  const milestones = tp.milestones ?? [];

  function toggleMilestone(id: string) {
    void patch({
      milestones: milestones.map((m) => (m.id === id ? { ...m, done: !m.done } : m)),
    });
  }
  function addMilestone() {
    if (!newMilestone.trim()) return;
    const next: Milestone[] = [
      ...milestones,
      { id: crypto.randomUUID(), title: newMilestone.trim(), done: false },
    ];
    setNewMilestone('');
    void patch({ milestones: next });
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <label className="text-xs text-ink-soft">Status</label>
        <select
          className="input !w-40 !py-1 text-xs"
          value={tp.status}
          onChange={(e) => patch({ status: e.target.value })}
        >
          {DELIVERY_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace('_', ' ')}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-xs text-ink-soft">Stack (comma-separated)</label>
        <div className="flex gap-2">
          <input
            className="input !py-1 text-xs"
            value={stackInput}
            onChange={(e) => setStackInput(e.target.value)}
            placeholder="Flutter, NestJS, Supabase"
          />
          <button
            onClick={() =>
              patch({ stack: stackInput.split(',').map((s) => s.trim()).filter(Boolean) })
            }
            className="rounded-lg border border-line px-2 py-1 text-xs text-ink-soft transition-colors hover:bg-surface-sunken"
          >
            Save
          </button>
        </div>
        {tp.stack.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {tp.stack.map((s) => (
              <span key={s} className="rounded bg-surface-sunken px-1.5 py-0.5 font-mono text-xs text-ink-soft">
                {s}
              </span>
            ))}
          </div>
        )}
      </div>

      <div>
        <label className="mb-1 block text-xs text-ink-soft">
          Milestones ({milestones.filter((m) => m.done).length}/{milestones.length})
        </label>
        <ul className="space-y-1">
          {milestones.map((m) => (
            <li key={m.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={m.done} onChange={() => toggleMilestone(m.id)} />
              <span className={m.done ? 'text-ink-faint line-through' : 'text-ink-soft'}>
                {m.title}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex gap-2">
          <input
            className="input !py-1 text-xs"
            value={newMilestone}
            onChange={(e) => setNewMilestone(e.target.value)}
            placeholder="Add milestone"
            onKeyDown={(e) => e.key === 'Enter' && addMilestone()}
          />
          <button
            onClick={addMilestone}
            className="rounded-lg border border-line px-2 py-1 text-xs text-ink-soft transition-colors hover:bg-surface-sunken"
          >
            Add
          </button>
        </div>
      </div>
    </div>
  );
}

// ── DM delivery ───────────────────────────────────────────────────
function DmPanel({ deal }: { deal: Deal }) {
  const [eng, setEng] = useState<DmEngagement | null | undefined>(undefined);
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [newAcc, setNewAcc] = useState({ platform: '', handle: '' });
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const found = await apiClient<DmEngagement | null>(`/dm-engagements/by-deal/${deal.id}`);
    setEng(found);
    if (found) setAccounts(await apiClient<SocialAccount[]>(`/dm-engagements/${found.id}/social-accounts`));
  }, [deal.id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function start() {
    setErr(null);
    try {
      await apiClient('/dm-engagements', {
        method: 'POST',
        body: JSON.stringify({ dealId: deal.id }),
      });
      void load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not start delivery');
    }
  }

  async function toggleService(key: string) {
    if (!eng) return;
    const services = { ...eng.services, [key]: !eng.services?.[key] };
    const updated = await apiClient<DmEngagement>(`/dm-engagements/${eng.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ services }),
    });
    setEng(updated);
  }

  async function addAccount() {
    if (!eng || !newAcc.platform.trim()) return;
    await apiClient(`/dm-engagements/${eng.id}/social-accounts`, {
      method: 'POST',
      body: JSON.stringify({ platform: newAcc.platform.trim(), handle: newAcc.handle.trim() || undefined }),
    });
    setNewAcc({ platform: '', handle: '' });
    setAccounts(await apiClient<SocialAccount[]>(`/dm-engagements/${eng.id}/social-accounts`));
  }

  async function removeAccount(id: string) {
    await apiClient(`/social-accounts/${id}`, { method: 'DELETE' });
    setAccounts((prev) => prev.filter((a) => a.id !== id));
  }

  if (eng === undefined) return <Skeleton className="h-20 w-full" />;
  if (eng === null)
    return (
      <div className="space-y-1">
        <button
          onClick={start}
          className="rounded-lg bg-ink px-3 py-1.5 text-xs font-medium text-paper transition-colors hover:bg-ink/85"
        >
          Start DM engagement
        </button>
        {err && <p className="text-xs text-brick">{err}</p>}
      </div>
    );

  async function changeStatus(status: string) {
    if (!eng) return;
    const updated = await apiClient<DmEngagement>(`/dm-engagements/${eng.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    setEng(updated);
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <label className="text-xs text-ink-soft">Status</label>
        <select
          className="input !w-40 !py-1 text-xs"
          value={eng.status}
          onChange={(e) => changeStatus(e.target.value)}
        >
          {DELIVERY_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace('_', ' ')}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-xs text-ink-soft">Services</label>
        <div className="flex flex-wrap gap-1.5">
          {DM_SERVICES.map((s) => {
            const on = !!eng.services?.[s.key];
            return (
              <button
                key={s.key}
                onClick={() => toggleService(s.key)}
                className={`rounded-full px-2 py-0.5 text-xs font-medium transition-colors ${
                  on ? 'bg-rust text-white' : 'bg-surface-sunken text-ink-soft hover:bg-line'
                }`}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between">
          <label className="text-xs text-ink-soft">Social accounts ({accounts.length})</label>
          <Link
            href={`/calendar?engagementId=${eng.id}`}
            className="text-xs font-medium text-rust hover:underline"
          >
            Open content calendar →
          </Link>
        </div>
        <ul className="space-y-1">
          {accounts.map((a) => (
            <li key={a.id} className="flex items-center justify-between rounded-lg border border-line px-2 py-1 text-sm">
              <span className="text-ink-soft">
                {a.platform}
                {a.handle ? ` · ${a.handle}` : ''}
              </span>
              <button onClick={() => removeAccount(a.id)} className="text-xs text-brick hover:underline">
                Remove
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex gap-2">
          <input
            className="input !py-1 text-xs"
            placeholder="Platform"
            value={newAcc.platform}
            onChange={(e) => setNewAcc((s) => ({ ...s, platform: e.target.value }))}
          />
          <input
            className="input !py-1 text-xs"
            placeholder="Handle"
            value={newAcc.handle}
            onChange={(e) => setNewAcc((s) => ({ ...s, handle: e.target.value }))}
          />
          <button
            onClick={addAccount}
            className="rounded-lg border border-line px-2 py-1 text-xs text-ink-soft transition-colors hover:bg-surface-sunken"
          >
            Add
          </button>
        </div>
      </div>
    </div>
  );
}
