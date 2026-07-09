'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiClient } from '@/lib/api-client';
import { Skeleton } from '@/components/skeleton';
import { LEAD_STATUSES, STATUS_COLOR, TEMP_COLOR, type Lead, type LeadStatus } from '@/lib/types';

export default function BoardPage() {
  const [board, setBoard] = useState<Record<LeadStatus, Lead[]> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient<Record<LeadStatus, Lead[]>>('/leads/board')
      .then(setBoard)
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load board'));
  }, []);

  return (
    <div className="px-8 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Pipeline</h1>
        <Link
          href="/leads"
          className="rounded-lg border border-line px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-surface-sunken"
        >
          List view
        </Link>
      </div>

      {error && <p className="mb-4 text-sm text-brick">{error}</p>}

      <div className="flex gap-4 overflow-x-auto pb-4">
        {LEAD_STATUSES.map((status) => {
          const items = board?.[status] ?? [];
          return (
            <div key={status} className="w-72 shrink-0">
              <div className="mb-2 flex items-center justify-between">
                <span className={`pill ${STATUS_COLOR[status]}`}>
                  {status.replace('_', ' ')}
                </span>
                <span className="font-mono text-xs text-ink-faint">{board ? items.length : ''}</span>
              </div>
              <div className="space-y-2">
                {!board ? (
                  <>
                    <div className="rounded-lg border border-line bg-surface p-3">
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="mt-2 h-3 w-1/2" />
                    </div>
                    <div className="rounded-lg border border-line bg-surface p-3">
                      <Skeleton className="h-4 w-2/3" />
                      <Skeleton className="mt-2 h-3 w-1/3" />
                    </div>
                  </>
                ) : (
                  items.map((lead) => (
                  <Link
                    key={lead.id}
                    href={`/leads/${lead.id}`}
                    className="block rounded-lg border border-line bg-surface p-3 transition-colors hover:border-rust/40 hover:shadow-[0_1px_3px_rgba(34,26,18,0.06)]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium text-ink">{lead.name}</p>
                      <span className={`pill shrink-0 ${TEMP_COLOR[lead.temperature]}`}>
                        {lead.temperature}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-ink-soft">
                      {lead.track === 'TECH' ? 'Tech' : 'Digital Mktg'} ·{' '}
                      {lead.owner?.fullName ?? 'Unassigned'}
                    </p>
                  </Link>
                  ))
                )}
                {board && items.length === 0 && (
                  <p className="rounded-lg border border-dashed border-line p-3 text-center text-xs text-ink-faint">
                    Empty
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
