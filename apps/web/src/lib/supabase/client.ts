'use client';

import { createBrowserClient } from '@supabase/ssr';

export function createClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || supabaseUrl.includes('YOUR_PROJECT_REF')) {
    throw new Error('Supabase URL is not configured.');
  }
  if (
    !supabaseAnonKey ||
    supabaseAnonKey === 'PASTE_SUPABASE_ANON_KEY_HERE' ||
    supabaseAnonKey === 'local-dev-placeholder' ||
    supabaseAnonKey.includes('YOUR_ANON')
  ) {
    throw new Error('Supabase anon key is not configured.');
  }

  return createBrowserClient(
    supabaseUrl,
    supabaseAnonKey,
  );
}
