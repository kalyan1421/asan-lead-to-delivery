'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '@/lib/api-client';
import { ROLE_LABEL } from '@/lib/roles';
import type { TeamMember, TeamRole } from '@/lib/types';

const ROLES: TeamRole[] = [
  'ADMIN',
  'LEAD_MANAGER',
  'AD_MANAGER',
  'SOCIAL_HANDLER',
  'CREATIVE',
  'CLIENT',
];

const EMPTY_FORM = { fullName: '', email: '', role: 'LEAD_MANAGER' as TeamRole };

export default function TeamPage() {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [rowError, setRowError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setMembers(await apiClient<TeamMember[]>('/users'));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load team members');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function updateRole(id: string, role: TeamRole) {
    setRowError(null);
    try {
      await apiClient(`/users/${id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      await load();
    } catch (e) {
      setRowError(e instanceof Error ? e.message : 'Failed to update role');
    }
  }

  async function toggleActive(member: TeamMember) {
    setRowError(null);
    try {
      await apiClient(`/users/${member.id}/active`, {
        method: 'PATCH',
        body: JSON.stringify({ active: !member.active }),
      });
      await load();
    } catch (e) {
      setRowError(e instanceof Error ? e.message : 'Failed to update status');
    }
  }

  return (
    <div className="px-8 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Team</h1>
          <p className="text-sm text-ink-soft">{members.length} members</p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="rounded-lg bg-rust px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-rust-dark"
        >
          + Add member
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-brick-bg px-4 py-3 text-sm text-brick">{error}</div>
      )}
      {rowError && (
        <div className="mb-4 rounded-lg bg-brick-bg px-4 py-3 text-sm text-brick">{rowError}</div>
      )}

      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <table className="w-full text-sm">
          <thead className="bg-surface-sunken text-left text-xs uppercase tracking-wide text-ink-soft">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Auth linked</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-ink-faint">
                  Loading…
                </td>
              </tr>
            ) : members.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-ink-faint">
                  No team members yet.
                </td>
              </tr>
            ) : (
              members.map((m) => (
                <tr key={m.id} className="border-t border-line">
                  <td className="px-4 py-3 font-medium text-ink">{m.fullName}</td>
                  <td className="px-4 py-3 text-ink-soft">{m.email}</td>
                  <td className="px-4 py-3">
                    <select
                      className="input !py-1"
                      value={m.role}
                      onChange={(e) => void updateRole(m.id, e.target.value as TeamRole)}
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {ROLE_LABEL[r]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    {m.authId ? (
                      <span className="pill bg-moss-bg text-moss">Yes</span>
                    ) : (
                      <span className="pill bg-gold-bg text-gold">Pending first login</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => void toggleActive(m)}
                      className={`pill transition-colors ${
                        m.active
                          ? 'bg-moss-bg text-moss hover:bg-moss/20'
                          : 'bg-surface-sunken text-ink-faint hover:bg-line'
                      }`}
                    >
                      {m.active ? 'Active' : 'Inactive'}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <NewMemberModal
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

function NewMemberModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: () => void;
}) {
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await apiClient('/users', {
        method: 'POST',
        body: JSON.stringify({
          fullName: form.fullName.trim(),
          email: form.email.trim().toLowerCase(),
          role: form.role,
        }),
      });
      onCreated();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to add member');
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 px-4">
      <div className="w-full max-w-md rounded-xl bg-surface p-6 shadow-xl">
        <h2 className="mb-4 font-display text-lg font-semibold text-ink">Add team member</h2>
        <p className="mb-4 text-sm text-ink-soft">
          This creates their record in the system. They still need to sign up (or have an
          account created) in Supabase Auth with the same email — their first login links the
          two automatically.
        </p>
        <div className="space-y-3">
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink">Full name *</span>
            <input
              className="input"
              value={form.fullName}
              onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink">Email *</span>
            <input
              type="email"
              className="input"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink">Role *</span>
            <select
              className="input"
              value={form.role}
              onChange={(e) => setForm((f) => ({ ...f, role: e.target.value as TeamRole }))}
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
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
            disabled={saving || !form.fullName.trim() || !form.email.trim()}
            onClick={save}
            className="rounded-lg bg-rust px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-rust-dark disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Add member'}
          </button>
        </div>
      </div>
    </div>
  );
}
