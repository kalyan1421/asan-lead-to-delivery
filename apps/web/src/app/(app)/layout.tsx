'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { apiClient } from '@/lib/api-client';
import { navForRole } from '@/lib/roles';
import { MeProvider, type Me } from '@/lib/use-me';
import { SignOutButton } from './sign-out-button';
import { AppShell } from './app-shell';

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [me, setMe] = useState<Me | null>(null);
  const [provisionError, setProvisionError] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let cancelled = false;

    createClient()
      .auth.getUser()
      .then(async ({ data: { user } }) => {
        if (cancelled) return;
        if (!user) {
          const url = new URL('/login', window.location.origin);
          url.searchParams.set('redirect', pathname);
          router.replace(url.pathname + url.search);
          return;
        }

        try {
          const result = await apiClient<Me>('/auth/me');
          if (!cancelled) setMe(result);
        } catch {
          if (!cancelled) {
            setProvisionError(
              'Your team account is not provisioned yet. Ask an admin to add you, then sign in again.',
            );
          }
        } finally {
          if (!cancelled) setChecked(true);
        }
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!checked) {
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

  if (!me) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <div className="max-w-md rounded-xl border border-gold-bg bg-gold-bg/50 p-6 text-center">
          <p className="mb-4 text-sm text-gold">{provisionError}</p>
          <SignOutButton />
        </div>
      </main>
    );
  }

  const nav = navForRole(me.role);

  return (
    <MeProvider value={me}>
      <AppShell nav={nav} me={{ fullName: me.fullName, role: me.role }}>
        {children}
      </AppShell>
    </MeProvider>
  );
}
