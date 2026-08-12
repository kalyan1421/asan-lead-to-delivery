'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '@/lib/api-client';
import { Skeleton } from '@/components/skeleton';
import { Modal } from '@/components/modal';
import { PageHeader } from '@/components/page-header';
import { EmptyState } from '@/components/empty-state';
import { ROLE_LABEL } from '@/lib/roles';
import type { TeamMember, TeamRole } from '@/lib/types';

const ROLES: TeamRole[] = [
  'ADMIN',
  'LEAD_MANAGER',
  'AD_MANAGER',
  'SOCIAL_HANDLER',
  'TELECALLER',
  'CREATIVE',
  'CLIENT',
];

const EMPTY_FORM = { fullName: '', email: '', role: 'LEAD_MANAGER' as TeamRole, password: '' };

export default function TeamPage() {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TeamMember | null>(null);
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
      <PageHeader
        title="Team"
        subtitle={`${members.length} members`}
        actions={
          <button
            onClick={() => setModalOpen(true)}
            className="rounded-lg bg-rust px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-rust-dark"
          >
            + Add member
          </button>
        }
      />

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
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="border-t border-line">
                  {Array.from({ length: 6 }).map((__, j) => (
                    <td key={j} className="px-4 py-3">
                      <Skeleton className="h-4 w-full" />
                    </td>
                  ))}
                </tr>
              ))
            ) : members.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-0">
                  <EmptyState
                    message="No team members yet."
                    hint="Add your teammates so they can sign in and pick up leads and delivery work."
                  />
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
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => setEditing(m)}
                      className="text-xs font-medium text-rust hover:underline"
                    >
                      Edit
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

      {editing && (
        <EditMemberModal
          member={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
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

  const password = form.password.trim();
  const passwordTooShort = password.length > 0 && password.length < 8;

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const pw = form.password.trim();
      await apiClient('/users', {
        method: 'POST',
        body: JSON.stringify({
          fullName: form.fullName.trim(),
          email: form.email.trim().toLowerCase(),
          role: form.role,
          ...(pw ? { password: pw } : {}),
        }),
      });
      onCreated();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to add member');
      setSaving(false);
    }
  }

  return (
    <Modal onClose={onClose} className="w-full max-w-md rounded-xl bg-surface p-6 shadow-xl">
        <h2 className="mb-4 font-display text-lg font-semibold text-ink">Add team member</h2>
        <p className="mb-4 text-sm text-ink-soft">
          Set a password to create their login immediately — they can sign in right away.
          Leave it blank to just provision the record; their first Supabase Auth login with
          the same email links the two automatically.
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
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink">Password</span>
            <input
              type="password"
              autoComplete="new-password"
              className="input"
              placeholder="Optional — min 8 characters"
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            />
            {passwordTooShort && (
              <span className="mt-1 block text-xs text-brick">
                Password must be at least 8 characters.
              </span>
            )}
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
            disabled={saving || !form.fullName.trim() || !form.email.trim() || passwordTooShort}
            onClick={save}
            className="rounded-lg bg-rust px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-rust-dark disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Add member'}
          </button>
        </div>
    </Modal>
  );
}

function EditMemberModal({
  member,
  onClose,
  onSaved,
}: {
  member: TeamMember;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [fullName, setFullName] = useState(member.fullName);
  const [email, setEmail] = useState(member.email);
  const [role, setRole] = useState<TeamRole>(member.role);
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pw = password.trim();
  const passwordTooShort = pw.length > 0 && pw.length < 8;

  async function save() {
    setSaving(true);
    setError(null);
    try {
      if (fullName.trim() !== member.fullName || email.trim().toLowerCase() !== member.email) {
        await apiClient(`/users/${member.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            fullName: fullName.trim(),
            email: email.trim().toLowerCase(),
          }),
        });
      }
      if (role !== member.role) {
        await apiClient(`/users/${member.id}/role`, {
          method: 'PATCH',
          body: JSON.stringify({ role }),
        });
      }
      if (pw) {
        await apiClient(`/users/${member.id}/password`, {
          method: 'PATCH',
          body: JSON.stringify({ password: pw }),
        });
      }
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save changes');
      setSaving(false);
    }
  }

  const isPending = member.email.startsWith('pending.');

  return (
    <Modal onClose={onClose} className="w-full max-w-md rounded-xl bg-surface p-6 shadow-xl">
        <h2 className="mb-4 font-display text-lg font-semibold text-ink">Edit team member</h2>
        {isPending && (
          <p className="mb-4 rounded-lg bg-gold-bg p-2 text-xs text-gold">
            This is a placeholder email. Replace it with their real address so their Supabase
            Auth login can link to this record.
          </p>
        )}
        <div className="space-y-3">
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink">Full name *</span>
            <input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink">Email *</span>
            <input
              type="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink">Role *</span>
            <select
              className="input"
              value={role}
              onChange={(e) => setRole(e.target.value as TeamRole)}
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink">New password</span>
            <input
              type="password"
              autoComplete="new-password"
              className="input"
              placeholder="Leave blank to keep unchanged"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <span className={`mt-1 block text-xs ${passwordTooShort ? 'text-brick' : 'text-ink-soft'}`}>
              {passwordTooShort
                ? 'Password must be at least 8 characters.'
                : 'Sets their login password. Creates the login if they haven’t signed in yet.'}
            </span>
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
            disabled={saving || !fullName.trim() || !email.trim() || passwordTooShort}
            onClick={save}
            className="rounded-lg bg-rust px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-rust-dark disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
    </Modal>
  );
}
