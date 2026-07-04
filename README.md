# Asan Lead-to-Delivery

Internal, team-only platform for the full lifecycle: **lead capture → follow-up → conversion (client + SOW) → delivery (tech + digital-marketing + content calendar) → reports**. One shared data model connects every stage.

See [`BUILD_PLAN.md`](BUILD_PLAN.md) for the phase-by-phase plan and the source TDD.

## Stack
- **apps/api** — NestJS modular monolith (REST), Prisma, Supabase Auth (JWKS)
- **apps/web** — Next.js (App Router), Supabase SSR auth, Tailwind v4
- **apps/worker** — BullMQ processors + cron (reminders, reports, notifier)
- **DB** — Supabase Postgres (ap-south-1) + RLS · **Queue** — Redis · **Email** — Resend

## Prerequisites
- Node ≥ 20, pnpm 10
- Docker Desktop (runs local Postgres + Redis — see [`docker-compose.yml`](docker-compose.yml))
- A Supabase project in `ap-south-1` for **Auth** (and Storage/SOW docs) — needed even in
  local dev, since there's no local Supabase Auth container here (see provisioning below)

## Setup
```bash
pnpm install

# env — copy templates and fill in Supabase + Resend values
cp .env.example apps/api/.env         # then edit
cp apps/web/.env.example apps/web/.env.local
cp apps/worker/.env.example apps/worker/.env

# local dependencies (Postgres :5434, Redis :6380 — non-standard ports to avoid clashing
# with other projects on a shared dev machine)
docker compose up -d

# database
pnpm db:generate      # prisma client
pnpm db:deploy        # apply migrations to the fresh container DB (uses DIRECT_URL)
pnpm db:rls           # apply RLS policies (optional in dev)
pnpm db:seed          # first ADMIN from ADMIN_EMAIL

# run all three services
pnpm dev              # api :4000 · web :3000 · worker
```

`apps/api/.env` and `apps/worker/.env` ship with `DATABASE_URL`/`DIRECT_URL` pointing at the
Docker Postgres (`localhost:5434`) and `REDIS_URL` at the Docker Redis (`localhost:6380`) by
default; the Supabase cloud Postgres connection strings are included commented-out for
switching to staging/prod. Supabase Auth (`SUPABASE_URL`/`SUPABASE_JWKS_URL`) always points
at the cloud project — that part isn't dockerized.

Then create the ADMIN's Supabase Auth user (same email as `ADMIN_EMAIL`) in the
Supabase dashboard → Authentication → Users, and sign in at http://localhost:3000/login.
The first login JIT-links the Supabase `auth_id` to the seeded team row.

## Provisioning Supabase (ap-south-1)
Create the project in the Supabase dashboard (region *Mumbai / ap-south-1*), then copy:
- Project URL → `SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_URL`
- `anon` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- Connection strings → `DATABASE_URL` (pooled 6543) and `DIRECT_URL` (5432)

JWTs are verified via the project JWKS endpoint (asymmetric keys). If your project
still uses the legacy shared secret, set `SUPABASE_JWT_SECRET` instead.

## API docs
Swagger at http://localhost:4000/api/docs once the API is running.

## Status
Phase 0 (spine) complete: schema, Supabase Auth guard, roles + permission matrix,
users, health, RLS scaffolding, web auth shell, worker bootstrap. Phase 1 (lead core)
is next — see `BUILD_PLAN.md`.
