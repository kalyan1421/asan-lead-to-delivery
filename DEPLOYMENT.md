# Deployment — Firebase (frontend) + Render (API) + Supabase (DB + cron)

A fully-free stack. The Next.js frontend is a **static export** (`output: 'export'`)
served by **Firebase Hosting** — no Cloud Run, no Cloud Build, no Blaze plan
required. The NestJS API runs on **Render** (free web service). Postgres +
Auth + the daily reminder cron all live on **Supabase** (ap-south-1 / Mumbai).
There is **no Redis and no background worker** — the API sends email directly via
Resend, and Supabase `pg_cron` triggers the daily reminder scan.

```
 Browser ──▶ Firebase Hosting (apps/web/out, static export)
                │  browser calls the API directly (NEXT_PUBLIC_API_URL, CORS)
                ▼
            Render: asan-api (NestJS) ──▶ Supabase Postgres
                │                     └──▶ Resend (email, direct)
                ▲
   Supabase pg_cron ──POST /api/reminders/scan (x-cron-secret)──┘   02:30 UTC = 08:00 IST
```

> The frontend has no server: auth guarding (redirect to `/login`) and all data
> fetching happen client-side (`src/lib/api-client.ts`), calling the Render API's
> origin directly. There is no `/api/*` rewrite proxy — the API's `CORS_ORIGINS`
> must include the Firebase Hosting domain. Two routes have a dynamic id segment
> (`/clients/[id]`, `/leads/[id]`); since static export can't pre-render every id,
> each ships one build-time placeholder page and `firebase.json` rewrites any
> `/clients/<anything>` or `/leads/<anything>` request to it — the client then
> reads the real id from the URL at runtime via `useParams()`.

---

## Prerequisites

- The `main` branch is pushed to `github.com/kalyan1421/asan-lead-to-delivery`.
- A Render account and a Firebase project (any plan — static Hosting is free,
  no Blaze required), with the Firebase CLI logged in (`firebase login`).
- Supabase project credentials: `DATABASE_URL`, `DIRECT_URL`, `SUPABASE_URL`,
  `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
- A `RESEND_API_KEY` (for reminder / notification emails).

> **Order matters:** deploy the **API on Render first** so you have its public URL,
> then build the **frontend with that API URL** (Part 2), then come back
> and set the API's `CORS_ORIGINS` to the Firebase domain and wire up `pg_cron`.

---

## Part 1 — API on Render (Blueprint)

1. **New → Blueprint** in the Render dashboard. Select this repo; Render reads
   [`render.yaml`](render.yaml) and shows one service: `asan-api`. Click **Apply**.

2. Render prompts for every `sync: false` (secret) var. Fill them in:

   **Env group `asan-shared`:**

   | Key | Value |
   |-----|-------|
   | `DATABASE_URL` | Supabase **pooled** URL — `...pooler.supabase.com:6543/postgres?pgbouncer=true` |
   | `DIRECT_URL` | Supabase **direct** URL — `...pooler.supabase.com:5432/postgres` |
   | `SUPABASE_URL` | `https://<ref>.supabase.co` |
   | `SUPABASE_SERVICE_ROLE_KEY` | service-role secret |
   | `RESEND_API_KEY` | your Resend key |

   **`asan-api` extra vars:**

   | Key | Value |
   |-----|-------|
   | `WEB_URL` | leave as `http://localhost:1212` for now; update to the Firebase domain after Part 2 (used in reminder-email links) |
   | `CORS_ORIGINS` | leave as `http://localhost:1212` for now; update after Part 2 |
   | `SUPABASE_ANON_KEY` | anon/publishable key |
   | `SUPABASE_JWT_SECRET` | only if your project still uses the legacy HS256 secret — otherwise leave blank (JWKS is auto-derived from `SUPABASE_URL`) |

   `REMINDER_SCAN_SECRET` is **auto-generated** by the blueprint (`generateValue: true`).
   `API_PORT`, `NODE_VERSION`, `EMAIL_FROM`, `TZ` are already wired — no action.

3. Let it build. The API's `startCommand` runs `prisma migrate deploy` + RLS on
   boot, so the schema is created automatically. Watch for a green **Live** status
   and a passing health check at `/api/health/ready`.

4. **First deploy only — seed the first ADMIN user.** Open the `asan-api` service →
   **Shell** and run:
   ```bash
   pnpm db:seed
   ```
   (Skip on later deploys — it's a one-time bootstrap.)

5. Copy the API URL, e.g. `https://asan-api.onrender.com`.

6. Copy the generated `REMINDER_SCAN_SECRET` value: `asan-api` → **Environment** →
   reveal `REMINDER_SCAN_SECRET`. You'll need it in Part 3.

### Notes / cost
- `asan-api` is on the **free** plan. Free web services **cold-start** (~30–60s)
  after 15 min idle. The daily cron POST simply wakes it — fine for a daily job.
  For interactive use, the first request after idle is slow; bump `asan-api` to
  `starter` to remove cold starts. That's the only reason you'd ever pay.

---

## Part 2 — Frontend on Firebase Hosting (static export)

The app is a static export (`output: 'export'` in `next.config.mjs`) — there's
no server, so the browser calls the Render API's origin directly. Two routes
(`/clients/[id]`, `/leads/[id]`) ship a single build-time placeholder page each;
`firebase.json` rewrites any `/clients/<id>` or `/leads/<id>` request to it, and
the client reads the real id from the URL via `useParams()` at runtime.

1. Set `.firebaserc` default project to your Firebase project id (`firebase use <project-id>`).
2. Fill in `apps/web/.env.local` (or CI env) with:

   | Var | Value |
   |-----|-------|
   | `NEXT_PUBLIC_SUPABASE_URL` | `https://<ref>.supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon/publishable key |
   | `NEXT_PUBLIC_API_URL` | Render API root **without** `/api`, e.g. `https://asan-api.onrender.com` |

   These are all baked into the static JS bundle at build time (`NEXT_PUBLIC_*`
   vars are public — the Supabase anon key and API URL are meant to be).

3. Build and deploy:
   ```bash
   pnpm --filter web build     # writes apps/web/out
   firebase deploy --only hosting
   ```
4. Copy the Hosting URL, e.g. `https://<project-id>.web.app`.

> Redeploys are a manual `build` + `firebase deploy --only hosting` (no GitHub
> integration) — rerun both whenever `apps/web` changes or `NEXT_PUBLIC_API_URL` changes.

---

## Part 3 — Wire everything together

1. In Render → `asan-api` → **Environment**, set both to the Firebase domain:
   ```
   CORS_ORIGINS = https://<project-id>.web.app
   WEB_URL      = https://<project-id>.web.app
   ```
   (Comma-separate `CORS_ORIGINS` to allow more than one, e.g. a custom domain.)
   Save — the API redeploys. This is required now — unlike a same-origin rewrite
   proxy, the static frontend calls the API's origin directly from the browser.

2. In **Supabase → Authentication → URL Configuration**, add the Firebase URL to
   **Site URL** / **Redirect URLs** so login redirects work.

3. **Schedule the daily reminder scan.** In Supabase → **SQL Editor**, enable the
   extensions once, then create the cron job (replace both placeholders):
   ```sql
   create extension if not exists pg_cron;
   create extension if not exists pg_net;

   select cron.schedule(
     'daily-reminder-scan',
     '30 2 * * *',                       -- 02:30 UTC = 08:00 IST
     $$
     select net.http_post(
       url     := 'https://asan-api.onrender.com/api/reminders/scan',
       headers := '{"Content-Type":"application/json","x-cron-secret":"<REMINDER_SCAN_SECRET>"}'::jsonb,
       body    := '{}'::jsonb,
       timeout_milliseconds := 90000     -- generous: the free API may cold-start
     );
     $$
   );
   ```
   Verify: `select * from cron.job;`

4. Smoke test:
   ```bash
   curl -fsS https://asan-api.onrender.com/api/health/ready        # {"status":"ok","db":"up"}
   # Reminder scan (should 403 without the secret, 200 with it):
   curl -fsS -X POST https://asan-api.onrender.com/api/reminders/scan \
     -H "x-cron-secret: <REMINDER_SCAN_SECRET>"                     # {"due":N,"notified":N}
   ```
   Then open the Firebase URL, log in, and confirm the dashboard loads leads.

---

## Redeploys

Render **auto-deploys on push to `main`** (`autoDeploy: true` in `render.yaml`).
The frontend does **not** auto-deploy — it's a manual `pnpm --filter web build`
+ `firebase deploy --only hosting` (repeat Part 2, steps 3–4) whenever
`apps/web` or `NEXT_PUBLIC_API_URL` changes. To change API infra (plan, env
wiring), edit [`render.yaml`](render.yaml) and push — Render re-syncs the blueprint.

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| API 5xx on boot / migrate errors | `DIRECT_URL` wrong or missing — migrations use it |
| Reminder emails never arrive | cron job not created, wrong `x-cron-secret`, or `RESEND_API_KEY` unset |
| `POST /api/reminders/scan` returns 403 | `x-cron-secret` doesn't match `REMINDER_SCAN_SECRET` on the API |
| Login works but API calls 401 | `SUPABASE_URL` mismatch, or missing `SUPABASE_JWT_SECRET` on a legacy project |
| Browser CORS error | `CORS_ORIGINS` doesn't exactly match the Firebase origin (scheme + host) |
| First deploy — can't log in | `pnpm db:seed` not run yet (Part 1, step 4) |
| Reminder-email links point at localhost | `WEB_URL` not updated to the Firebase domain (Part 3, step 1) |
| `/clients/<id>` or `/leads/<id>` shows the wrong/blank data | `firebase.json` rewrites for that path missing, or the id isn't read from `useParams()` client-side |
| Frontend changes don't show up after deploy | forgot to rerun `pnpm --filter web build` before `firebase deploy --only hosting` (no auto-deploy) |

---

> **Note:** `apps/worker` (the old BullMQ reminders worker) is no longer deployed —
> its logic now lives in the API (`POST /api/reminders/scan`, triggered by pg_cron).
> The folder is kept for reference but is not part of the deployment.
