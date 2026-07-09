'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { apiClient } from '@/lib/api-client';

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    createClient()
      .auth.getUser()
      .then(async ({ data: { user } }) => {
        if (!user) {
          router.replace('/login');
          return;
        }

        // Route CLIENT users to their portal; everyone else to the dashboard.
        let target = '/dashboard';
        try {
          const me = await apiClient<{ role: string }>('/auth/me');
          if (me.role === 'CLIENT') target = '/portal';
        } catch {
          // Not provisioned / API down — let the (app) layout handle messaging.
        }
        router.replace(target);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
