'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '@/lib/api-client';
import { Modal } from '@/components/modal';
import { PageHeader } from '@/components/page-header';
import { EmptyState } from '@/components/empty-state';
import { SkeletonCardGrid } from '@/components/skeleton';
import { DM_SERVICES, gstBreakdown, inr, type Package } from '@/lib/types';

const EMPTY_FORM = { key: '', label: '', monthlyAmount: '', tagline: '', services: [] as string[] };

export default function PackagesPage() {
  const [packages, setPackages] = useState<Package[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Package | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPackages(await apiClient<Package[]>('/packages'));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load packages');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggleActive(pkg: Package) {
    setRowError(null);
    try {
      await apiClient(`/packages/${pkg.id}/active`, {
        method: 'PATCH',
        body: JSON.stringify({ active: !pkg.active }),
      });
      await load();
    } catch (e) {
      setRowError(e instanceof Error ? e.message : 'Failed to update status');
    }
  }

  return (
    <div className="px-8 py-8">
      <PageHeader
        title="Packages"
        subtitle={`${packages.length} pricing tiers`}
        actions={
          <button
            onClick={() => setModalOpen(true)}
            className="rounded-lg bg-rust px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-rust-dark"
          >
            + New package
          </button>
        }
      />

      {error && (
        <div className="mb-4 rounded-lg bg-brick-bg px-4 py-3 text-sm text-brick">{error}</div>
      )}
      {rowError && (
        <div className="mb-4 rounded-lg bg-brick-bg px-4 py-3 text-sm text-brick">{rowError}</div>
      )}

      {loading ? (
        <SkeletonCardGrid />
      ) : packages.length === 0 ? (
        <EmptyState
          message="No packages yet."
          hint="Create a pricing tier to speed up deal setup — picking one prefills the amount and services."
          action={
            <button
              onClick={() => setModalOpen(true)}
              className="rounded-lg bg-rust px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-rust-dark"
            >
              + New package
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {packages.map((p) => (
            <div key={p.id} className="rounded-xl border border-line bg-surface p-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-display text-lg font-semibold text-ink">{p.label}</p>
                  <p className="font-mono text-xs text-ink-faint">{p.key}</p>
                </div>
                <button
                  onClick={() => void toggleActive(p)}
                  className={`pill transition-colors ${
                    p.active
                      ? 'bg-moss-bg text-moss hover:bg-moss/20'
                      : 'bg-surface-sunken text-ink-faint hover:bg-line'
                  }`}
                >
                  {p.active ? 'Active' : 'Inactive'}
                </button>
              </div>
              <p className="mt-2 text-sm text-ink-soft">
                {inr(p.monthlyAmount)}/mo + GST · {inr(gstBreakdown(Number(p.monthlyAmount)).total)}{' '}
                incl. GST
              </p>
              {p.tagline && <p className="mt-1 text-xs text-ink-faint">{p.tagline}</p>}
              {p.services.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1">
                  {p.services.map((s) => (
                    <span
                      key={s}
                      className="rounded bg-surface-sunken px-1.5 py-0.5 text-[10px] text-ink-soft"
                    >
                      {s.replace('_', ' ')}
                    </span>
                  ))}
                </div>
              )}
              <button
                onClick={() => setEditing(p)}
                className="mt-3 text-xs font-medium text-rust hover:underline"
              >
                Edit
              </button>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <PackageModal
          onClose={() => setModalOpen(false)}
          onSaved={() => {
            setModalOpen(false);
            void load();
          }}
        />
      )}

      {editing && (
        <PackageModal
          pkg={editing}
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

function PackageModal({
  pkg,
  onClose,
  onSaved,
}: {
  pkg?: Package;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = !!pkg;
  const [form, setForm] = useState(
    pkg
      ? {
          key: pkg.key,
          label: pkg.label,
          monthlyAmount: String(pkg.monthlyAmount),
          tagline: pkg.tagline ?? '',
          services: pkg.services,
        }
      : { ...EMPTY_FORM },
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleService(key: string) {
    setForm((f) => ({
      ...f,
      services: f.services.includes(key)
        ? f.services.filter((s) => s !== key)
        : [...f.services, key],
    }));
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const body = {
        label: form.label.trim(),
        monthlyAmount: Number(form.monthlyAmount),
        tagline: form.tagline.trim() || undefined,
        services: form.services,
      };
      if (isEdit) {
        await apiClient(`/packages/${pkg!.id}`, { method: 'PATCH', body: JSON.stringify(body) });
      } else {
        await apiClient('/packages', {
          method: 'POST',
          body: JSON.stringify({ ...body, key: form.key.trim().toUpperCase() }),
        });
      }
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save package');
      setSaving(false);
    }
  }

  return (
    <Modal onClose={onClose} className="w-full max-w-md rounded-xl bg-surface p-6 shadow-xl">
      <h2 className="mb-4 font-display text-lg font-semibold text-ink">
        {isEdit ? 'Edit package' : 'New package'}
      </h2>
      <div className="space-y-3">
        {!isEdit && (
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink">Key *</span>
            <input
              className="input"
              placeholder="STARTER"
              value={form.key}
              onChange={(e) => setForm((f) => ({ ...f, key: e.target.value }))}
            />
          </label>
        )}
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink">Label *</span>
          <input
            className="input"
            value={form.label}
            onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink">Monthly amount (₹, pre-GST) *</span>
          <input
            className="input"
            inputMode="numeric"
            value={form.monthlyAmount}
            onChange={(e) =>
              setForm((f) => ({ ...f, monthlyAmount: e.target.value.replace(/[^0-9]/g, '') }))
            }
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink">Tagline</span>
          <input
            className="input"
            value={form.tagline}
            onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))}
          />
        </label>
        <div>
          <span className="mb-1 block text-sm font-medium text-ink">Services</span>
          <div className="grid grid-cols-2 gap-1.5">
            {DM_SERVICES.map((s) => (
              <label key={s.key} className="flex items-center gap-2 text-xs text-ink-soft">
                <input
                  type="checkbox"
                  checked={form.services.includes(s.key)}
                  onChange={() => toggleService(s.key)}
                />
                {s.label}
              </label>
            ))}
          </div>
        </div>
      </div>

      {error && <p className="mt-3 text-sm text-brick">{error}</p>}

      <div className="mt-5 flex justify-end gap-2">
        <button onClick={onClose} className="rounded-lg px-3 py-2 text-sm text-ink-soft hover:bg-surface-sunken">
          Cancel
        </button>
        <button
          disabled={saving || !form.label.trim() || !form.monthlyAmount || (!isEdit && !form.key.trim())}
          onClick={save}
          className="rounded-lg bg-rust px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-rust-dark disabled:opacity-60"
        >
          {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create'}
        </button>
      </div>
    </Modal>
  );
}
