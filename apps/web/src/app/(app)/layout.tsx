import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { apiFetch } from '@/lib/api';
import { navForRole, type UserRole } from '@/lib/roles';
import { SignOutButton } from './sign-out-button';
import { AppShell } from './app-shell';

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
    <AppShell nav={nav} me={{ fullName: me.fullName, role: me.role }}>
      {children}
    </AppShell>
  );
}
