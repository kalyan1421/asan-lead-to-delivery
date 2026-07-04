-- Asan Lead-to-Delivery — RLS baseline (TDD §9: RLS enabled day 1).
--
-- The API talks to Postgres through Prisma using the service role, which
-- BYPASSES RLS — so enabling RLS here does NOT affect server-side queries.
-- These policies exist so that when Phase 4 adds direct supabase-js client
-- access, turning it on is a policy change, not a rewrite.
--
-- Idempotent: safe to re-run.

DO $$
DECLARE
  t text;
  app_tables text[] := ARRAY[
    'users','leads','followups','clients','deals','tech_projects',
    'dm_engagements','social_accounts','calendar_entries','sow_docs',
    'reminders','notifications'
  ];
BEGIN
  FOREACH t IN ARRAY app_tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY;', t);

    -- Deny by default: no policy for `anon`. Authenticated team members get
    -- a permissive baseline now; Phase 4 will tighten per-role / per-owner.
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I;', t || '_authenticated_all', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (true) WITH CHECK (true);',
      t || '_authenticated_all', t
    );
  END LOOP;
END $$;
