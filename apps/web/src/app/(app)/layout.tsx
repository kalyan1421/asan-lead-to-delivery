'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { ApiError, apiClient } from '@/lib/api-client';
import { navForRole } from '@/lib/roles';
import { MeProvider, type Me } from '@/lib/use-me';
import { SignOutButton } from './sign-out-button';
import { AppShell } from './app-shell';

/** Whether a stored session exists. Resolved locally, so it settles in ms. */
type SessionState = 'unknown' | 'in' | 'out';

const RETRY_DELAYS_MS = [2_000, 5_000, 10_000];

/**
 * Fetches the signed-in team member, retrying while the API is unreachable.
 *
 * A rejected token (401/403) is a real answer and gives up immediately. A
 * network failure is not — on the free tier the API sleeps after 15 minutes,
 * and the first request can die while the container boots. Reporting that as
 * "your account isn't provisioned" sends people to an admin over a cold start.
 */
async function resolveMe(): Promise<
  { ok: true; me: Me } | { ok: false; message: string }
> {
  for (let attempt = 0; ; attempt++) {
    try {
      return { ok: true, me: await apiClient<Me>('/auth/me') };
    } catch (e) {
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
        return {
          ok: false,
          message:
            'Your team account is not provisioned yet. Ask an admin to add you, then sign in again.',
        };
      }
      if (attempt >= RETRY_DELAYS_MS.length) {
        return {
          ok: false,
          message:
            "Couldn't reach the server. It may still be starting up — reload in a moment.",
        };
      }
      await new Promise((r) => setTimeout(r, RETRY_DELAYS_MS[attempt]));
    }
  }
}

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [me, setMe] = useState<Me | null>(null);
  const [provisionError, setProvisionError] = useState<string | null>(null);
  const [session, setSession] = useState<SessionState>('unknown');

  useEffect(() => {
    let cancelled = false;

    // getSession() reads the persisted session from local storage — no network
    // — so the shell can paint immediately. This used to be getUser(), which
    // round-trips to Supabase, and the whole app then waited on /auth/me before
    // rendering anything. On a cold-starting API that meant a blank spinner for
    // the entire boot rather than a visible, loading workspace.
    createClient()
      .auth.getSession()
      .then(({ data: { session } }) => {
        if (cancelled) return;
        if (!session) {
          setSession('out');
          const url = new URL('/login', window.location.origin);
          url.searchParams.set('redirect', pathname);
          router.replace(url.pathname + url.search);
          return;
        }
        setSession('in');

        // Resolves the team member and confirms the token server-side.
        // Deliberately not awaited before rendering: the page's own requests
        // now go out alongside this one instead of queueing behind it. Nothing
        // is leaked by rendering early — every API call is authorised on the
        // server, so an optimistic shell can only ever show empty state.
        void resolveMe().then((result) => {
          if (cancelled) return;
          if (result.ok) setMe(result.me);
          else setProvisionError(result.message);
        });
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Only the local session read blocks, and only for a moment. A signed-out
  // visitor waits here until the redirect lands rather than seeing app chrome.
  if (session !== 'in') {
    return (
      <main
        className="flex min-h-screen flex-col items-center justify-center gap-4 px-4"
        role="status"
        aria-live="polite"
      >
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-gold" />
        <p className="text-sm text-ink-faint">Loading your workspace…</p>
      </main>
    );
  }

  if (provisionError) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <div className="max-w-md rounded-xl border border-gold-bg bg-gold-bg/50 p-6 text-center">
          <p className="mb-4 text-sm text-gold">{provisionError}</p>
          <SignOutButton />
        </div>
      </main>
    );
  }

  return (
    <MeProvider value={me}>
      {/* nav is empty until `me` arrives; AppShell renders placeholders. */}
      <AppShell nav={me ? navForRole(me.role) : []} me={me}>
        {children}
      </AppShell>
    </MeProvider>
  );
}
