import { redirect } from 'next/navigation';
import { apiFetch } from '@/lib/api';

export default async function Home() {
  // Route CLIENT users to their portal; everyone else to the dashboard.
  let target = '/dashboard';
  try {
    const me = await apiFetch<{ role: string }>('/auth/me');
    if (me.role === 'CLIENT') target = '/portal';
  } catch {
    // Not provisioned / API down — let the (app) layout handle messaging.
  }
  redirect(target);
}
