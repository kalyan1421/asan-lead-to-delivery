# Asan Lead-to-Delivery — Operations Runbook

**Owner:** Kalyan Kumar Bedugam (AK) · **Repo:** `asan-lead-to-delivery` (pnpm monorepo)
**Last verified:** 2026-07-03 (local stack boot — see [`BUILD_PLAN.md`](BUILD_PLAN.md) §6f)

## When to use this runbook
Use this when starting/stopping the stack, checking system health, deploying a change, or
responding to an incident (leads not showing up, reminders not firing, emails not sending,
login broken). For feature/architecture context see [`README.md`](README.md) and
[`BUILD_PLAN.md`](BUILD_PLAN.md).

---

## 1. System map

| App | Tech | Port | Role |
|---|---|---|---|
| `apps/api` | NestJS (REST) | `4000` | Business logic, Prisma/Postgres, Supabase Auth verification, enqueues jobs |
| `apps/web` | Next.js (App Router) | `1212` | UI, Supabase browser/SSR auth, proxies `/api/*` → API |
| `apps/worker` | BullMQ processors + cron | *(none — background process)* | Daily reminder scan (08:00 IST), sends emails via Resend |

Shared dependencies: **Postgres** via Prisma (local: dockerized; staging/prod: Supabase
ap-south-1), **Redis** (BullMQ queues `reminders` + `notifications`, local: dockerized),
**Resend** (email), **Supabase Storage** (SOW `.docx`), **Supabase Auth** (JWKS-verified
JWTs — always the cloud project, even in local dev).

```
apps/web ──HTTP──▶ apps/api ──▶ Postgres (Prisma)          [local: docker-compose, port 5434]
                       │            Supabase Storage (SOW docs)
                       └─enqueue─▶ Redis ──▶ apps/worker    [local: docker-compose, port 6380]
                                              (reminders + notifications)

Supabase Auth (cloud, JWKS) is used for login/session in every environment, including local dev.
```

**Local dev dependencies run in Docker** — see [`docker-compose.yml`](docker-compose.yml).
It brings up Postgres and Redis on non-standard host ports (`5434` / `6380`) to avoid
clashing with other projects' containers on a shared dev machine. Auth still hits the real
Supabase cloud project (there's no local Supabase Auth container here).

---

## 2. Prerequisites and access

- Node ≥ 20, pnpm 10 (`packageManager: pnpm@10.32.1`)
- Docker Desktop (or compatible) — runs local Postgres + Redis via
  [`docker-compose.yml`](docker-compose.yml)
- Supabase project access (dashboard) — needed for Auth even in local dev, plus Storage
  (SOW docs) and the DB password if pointing at cloud Postgres instead of Docker
- Resend API key (email; without it the worker only dev-logs emails)
- Env files populated: `apps/api/.env`, `apps/web/.env.local`, `apps/worker/.env`
  (templates: `.env.example` at root and per app)

---

## 3. Start / stop

### Start everything (dev)
```bash
docker compose up -d   # local Postgres (:5434) + Redis (:6380) — do this first
pnpm install
pnpm dev                # runs api, web, worker in parallel (pnpm --filter "./apps/*" dev)
```
Individually: `pnpm --filter api dev` (nest watch, :4000) · `pnpm --filter web dev` (next dev, :1212)
· `pnpm --filter worker dev` (ts-node-dev, no port).

First-time setup against a fresh `docker compose up -d`, run once:
```bash
pnpm db:generate
pnpm db:deploy    # applies existing migrations to the empty container DB
pnpm db:seed      # creates the first ADMIN (from ADMIN_EMAIL)
```

### Start everything (built / prod-like)
```bash
pnpm build                          # builds api, web, worker
pnpm --filter api start             # node dist/main.js   (:4000)
pnpm --filter web start             # next start -p 1212
pnpm --filter worker start          # node dist/main.js   (background)
```
The three apps are plain Node processes. On a persistent host they run under **PM2** using
[`ecosystem.config.cjs`](ecosystem.config.cjs) so they survive reboots and restart on crash,
behind **Caddy** ([`Caddyfile`](Caddyfile)) which terminates HTTPS and proxies to the web app:
```bash
pnpm build
pm2 start ecosystem.config.cjs      # api (:4000, localhost) · worker · web (127.0.0.1:1212)
pm2 save && pm2 startup             # persist across reboots (run the printed command once)
```
Only the web app is public: Caddy → `127.0.0.1:1212`, and the web app proxies `/api/*` to the
API on localhost — the API and worker never listen on a public interface. There is no
CI/CD pipeline yet; deploys run via [`scripts/deploy.sh`](scripts/deploy.sh) (see §5).

### Stop
- Dev: `Ctrl-C` in each `pnpm dev` terminal (or kill the parallel `pnpm dev` process group).
- Prod-like: send `SIGTERM`/`SIGINT` to each process. The worker handles this gracefully —
  it closes both BullMQ workers/queue and disconnects Prisma before exiting
  ([`apps/worker/src/main.ts`](apps/worker/src/main.ts)).
- Local dependencies: `docker compose down` stops Postgres + Redis (data persists in the
  named volumes; add `-v` only if you intentionally want to wipe local data).

---

## 4. Health checks

| Check | Command | Healthy response |
|---|---|---|
| API liveness | `curl http://localhost:4000/api/health` | `{"status":"ok","service":"asan-lead-to-delivery-api"}` |
| API readiness (DB) | `curl http://localhost:4000/api/health/ready` | `{"status":"ok","db":"up"}` (degraded → `db:"down"` = Postgres unreachable) |
| API docs (sanity the app booted) | open `http://localhost:4000/api/docs` | Swagger UI loads |
| Web | open `http://localhost:1212/login` | Login page renders |
| Worker | check process logs | `[worker] reminders ready`, `[worker] notifications ready`, `[worker] online` |
| Docker deps up | `docker compose ps` | both `asan-ltd-postgres` and `asan-ltd-redis` show `healthy` |
| Redis reachability (local) | `docker exec asan-ltd-redis redis-cli ping` (or `redis-cli -u $REDIS_URL ping`) | `PONG` |
| Postgres reachability (local) | `docker exec asan-ltd-postgres pg_isready -U asan -d asan_lead_to_delivery` (or `psql "$DIRECT_URL" -c "select 1"`) | accepting connections / returns `1` |

Auth sanity: an unauthenticated request to any non-`@Public()` API route should return `401`
(e.g. `curl -i http://localhost:4000/api/leads`).

---

## 5. Deploy procedure

One command wraps the whole flow — [`scripts/deploy.sh`](scripts/deploy.sh) — which pulls,
installs, migrates the DB **before** restarting binaries (both read the same schema), builds,
and restarts PM2 in the safe order (api → worker → web):

```bash
./scripts/deploy.sh
```

It is idempotent and safe to re-run. The manual equivalent, if you need to run a step in
isolation:

1. **Pull + install** — `git pull --ff-only && pnpm install --frozen-lockfile`
2. **Database**
   ```bash
   pnpm db:generate      # regenerate Prisma client for the new schema
   pnpm db:deploy        # prisma migrate deploy — applies pending migrations (uses DIRECT_URL)
   pnpm db:rls           # re-apply RLS policies if prisma/rls/*.sql changed (safe to re-run)
   ```
3. **Build** — `pnpm build` (api nest build + web next build + worker tsc)
4. **Restart services** (this order, so the worker doesn't process jobs against a schema the
   API hasn't started expecting yet):
   ```bash
   pm2 restart api && pm2 restart worker && pm2 restart web
   ```
5. **Verify** — run the health checks in §4, then smoke-test: log in, open `/leads`,
   open `/reports`, and confirm the worker log shows both queues `ready`.

> **First deploy on a fresh droplet:** also run `pnpm db:seed` (creates the first ADMIN from
> `ADMIN_EMAIL`), `pm2 save && pm2 startup`, and install the [`Caddyfile`](Caddyfile) —
> see §3. Then create a Supabase Auth user matching `ADMIN_EMAIL` so first login JIT-links.

### Rollback
- **Code:** redeploy the previous git commit/build artifact and restart the three services
  (steps 3–4 above against the old commit).
- **Database:** Prisma migrations are forward-only here (no down-migration scripts exist).
  If a migration must be reverted, write a compensating migration rather than editing
  history — do not hand-edit applied migration files in `apps/api/prisma/migrations/`.
- **RLS:** `prisma/rls/*.sql` files are idempotent re-applies; rolling back means editing the
  SQL and re-running `pnpm db:rls`, there's no automatic revert.

---

## 6. Environment variables

| Var | Used by | Notes |
|---|---|---|
| `DATABASE_URL` | api, worker | Local: `postgresql://asan:asan@localhost:5434/asan_lead_to_delivery` (docker-compose). Cloud: pooled Supabase connection (port 6543, `pgbouncer=true`) |
| `DIRECT_URL` | api, worker | Local: same as `DATABASE_URL` (no pooler needed). Cloud: direct Supabase connection (port 5432) — migrations only |
| `SUPABASE_URL` / `SUPABASE_JWKS_URL` | api | JWT verification (asymmetric keys) |
| `SUPABASE_JWT_SECRET` | api | HS256 fallback only if project uses legacy shared-secret JWTs |
| `SUPABASE_JWT_AUD` | api | Expected token audience, default `authenticated` |
| `SUPABASE_SERVICE_ROLE_KEY` | api | Storage uploads (SOW docs), server-side only — never expose to web |
| `SUPABASE_SOW_BUCKET` | api | Storage bucket name, default `sow-docs` |
| `API_PORT` / `CORS_ORIGINS` | api | Listen port + allowed origins |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | web | Browser/SSR Supabase Auth client |
| `API_URL` | web | Target for the `/api/*` rewrite proxy ([`next.config.mjs`](apps/web/next.config.mjs)) |
| `REDIS_URL` | api, worker | Local: `redis://localhost:6380` (docker-compose). Cloud/staging: managed Redis URL |
| `REMINDER_CRON` / `TZ` | worker | Daily scan schedule, default `0 8 * * *` / `Asia/Kolkata` |
| `RESEND_API_KEY` / `EMAIL_FROM` | worker | Email sending — unset means dev-log-only, no real emails sent |
| `WEB_URL` | worker | Used to build links inside reminder emails |
| `ADMIN_EMAIL` / `ADMIN_NAME` | api (seed only) | First ADMIN row created by `pnpm db:seed` |

Full reference templates: [`.env.example`](.env.example), [`apps/api/.env.example`](apps/api/.env.example),
[`apps/web/.env.example`](apps/web/.env.example), [`apps/worker/.env.example`](apps/worker/.env.example).

---

## 7. Common incidents

### 7.1 API returns 401 for everyone (including valid logins)
- **Likely cause:** `SUPABASE_JWKS_URL`/`SUPABASE_URL` wrong, Supabase project's signing key
  rotated, or clock skew.
- **Check:** `curl $SUPABASE_JWKS_URL` returns a JWKS document; confirm `SUPABASE_JWT_AUD`
  matches what Supabase issues (`authenticated`).
- **Fix:** correct the env var and restart the API. If the project still uses HS256 legacy
  keys, set `SUPABASE_JWT_SECRET` instead of relying on JWKS.

### 7.2 `/api/health/ready` returns `db: down`
- **Likely cause (local):** the `asan-ltd-postgres` container isn't running —
  `docker compose up -d` was never run this session, or Docker Desktop itself is down.
- **Likely cause (cloud):** Supabase unreachable, wrong `DATABASE_URL`, or pooler at
  connection limit.
- **Check:** `docker compose ps` (local) — expect `asan-ltd-postgres` healthy; or
  `psql "$DIRECT_URL" -c "select 1"` (cloud); Supabase dashboard → Database → status.
- **Fix:** `docker compose up -d` (local) or restore connectivity/credentials (cloud),
  restart API. If pooler-exhausted, check for connection leaks or scale the pool.

### 7.3 Reminders/notifications not firing
- **Likely cause (local):** `asan-ltd-redis` container isn't running (`ECONNREFUSED
  127.0.0.1:6380` / `::1:6380` in the api/worker logs) — most common cause is simply
  forgetting `docker compose up -d` after a machine restart, since containers don't
  auto-start unless Docker Desktop's "start on login" + `docker compose up -d --restart
  unless-stopped` semantics apply (they don't here by default).
- **Likely cause (general):** worker process down, or the repeatable job wasn't
  (re-)scheduled.
- **Check:** `docker compose ps` (local); worker logs for `[worker] reminders ready` /
  `[worker] notifications ready`; `docker exec asan-ltd-redis redis-cli ping`; inspect the
  `reminders` queue for the `daily-reminder-scan` repeatable job (BullMQ dashboard/CLI,
  jobId `daily-reminder-scan`).
- **Fix:** `docker compose up -d` if the container is down, then restart the worker (it
  re-adds the repeatable job idempotently on boot — see
  [`apps/worker/src/main.ts`](apps/worker/src/main.ts)). If Redis data was wiped (`docker
  compose down -v`), the repeat schedule is lost until the worker restarts and re-registers it.
- **Note:** reminder rows are deduped per `(lead, dueDate)`, so re-running the scan (e.g.
  after a restart) will not spam duplicate reminders/emails for the same due date.

### 7.4 Emails not being sent (Resend)
- **Likely cause:** `RESEND_API_KEY` unset (worker dev-logs instead of sending) or Resend
  API error.
- **Check:** worker logs around `sendEmail` calls; Resend dashboard for delivery/bounce status.
- **Fix:** set `RESEND_API_KEY`/`EMAIL_FROM` and restart the worker. A missing key is a
  silent no-op by design, not a crash — check logs, not just "is the worker up."

### 7.5 SOW `.docx` generation/download fails
- **Likely cause:** `SUPABASE_SERVICE_ROLE_KEY` missing/invalid, or the storage bucket
  (`SUPABASE_SOW_BUCKET`, default `sow-docs`) doesn't exist and creation failed.
- **Check:** Supabase dashboard → Storage → buckets; API logs around the `sow` module /
  `common/storage.service.ts`.
- **Fix:** verify the service-role key, confirm bucket exists (the wrapper lazy-creates it —
  needs the service-role key to succeed), retry generation.

### 7.6 Web app stuck redirecting to `/login` for a logged-in user
- **Likely cause:** Supabase session cookie not refreshing — check
  [`apps/web/src/middleware.ts`](apps/web/src/middleware.ts); usually a
  `NEXT_PUBLIC_SUPABASE_URL`/`ANON_KEY` mismatch between browser and server, or third-party
  cookie blocking.
- **Fix:** confirm both web env vars point at the same Supabase project as the API; clear
  cookies and re-login; check browser console for Supabase auth errors.

### 7.7 New team member can't log in after being seeded/added
- **Likely cause:** the Prisma `User` row exists but has no matching Supabase Auth user yet.
- **Fix:** create a Supabase Auth user (dashboard → Authentication → Users → **same email**,
  auto-confirm) — first login JIT-links `auth_id` to the existing team row. This applies to
  the seeded ADMIN too (`ADMIN_EMAIL`).

### 7.8 CORS errors in the browser
- **Likely cause:** `CORS_ORIGINS` on the API doesn't include the web app's origin.
- **Fix:** add the origin (comma-separated list) to `apps/api/.env`, restart API.

---

## 8. Escalation

Single-maintainer project — no on-call rotation. Escalation path:
1. Check logs of the affected service (API/web/worker stdout, or process manager logs).
2. Check Supabase dashboard (Database, Auth, Storage status) and Resend dashboard for
   upstream provider incidents.
3. If unresolved, contact **Kalyan Kumar Bedugam (AK)** — repo owner / Asan Innovators.

---

## 9. Useful commands reference

```bash
# DB
pnpm db:generate    # regenerate Prisma client
pnpm db:migrate      # create + apply a new migration (dev, uses DIRECT_URL)
pnpm db:deploy       # apply pending migrations (prod, uses DIRECT_URL)
pnpm db:rls          # (re-)apply RLS policies from apps/api/prisma/rls/*.sql
pnpm db:seed         # seed first ADMIN (from ADMIN_EMAIL) + sample team
pnpm db:studio       # Prisma Studio GUI

# Lint / build
pnpm lint
pnpm build
```
