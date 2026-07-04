import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { apiFetch } from '@/lib/api';
import { navForRole, ROLE_LABEL, type UserRole } from '@/lib/roles';
import { SignOutButton } from './sign-out-button';
import { NotificationBell } from './notification-bell';

interface Me {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
}

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  let me: Me | null = null;
  let provisionError: string | null = null;
  try {
    me = await apiFetch<Me>('/auth/me');
  } catch {
    provisionError =
      'Your team account is not provisioned yet. Ask an admin to add you, then sign in again.';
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
    <div className="flex min-h-screen">
      <aside className="flex w-60 shrink-0 flex-col border-r border-line bg-surface">
        <div className="border-b border-line px-5 py-4">
          <p className="font-display text-base font-semibold tracking-tight text-ink">
            Asan Innovators
          </p>
          <p className="text-xs text-ink-soft">Lead-to-Delivery</p>
        </div>
        <nav className="flex-1 space-y-0.5 px-3 py-4">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center justify-between rounded-lg px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-rust-light/40 hover:text-rust-dark"
            >
              <span>{item.label}</span>
              {item.phase > 0 && (
                <span className="rounded bg-surface-sunken px-1.5 py-0.5 font-mono text-[10px] text-ink-faint">
                  P{item.phase}
                </span>
              )}
            </Link>
          ))}
        </nav>
        <div className="border-t border-line px-5 py-4">
          <p className="text-sm font-medium text-ink">{me.fullName}</p>
          <p className="mb-2 text-xs text-ink-soft">{ROLE_LABEL[me.role]}</p>
          <SignOutButton />
        </div>
      </aside>
      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex h-14 shrink-0 items-center justify-end border-b border-line bg-surface px-6">
          <NotificationBell />
        </header>
        <main className="flex-1 overflow-auto bg-paper">{children}</main>
      </div>
    </div>
  );
}
