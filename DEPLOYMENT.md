# Deployment — Firebase (frontend) + Render (API) + Supabase (DB + cron)

A fully-free stack. The Next.js frontend runs on **Firebase App Hosting** (SSR on
Cloud Run). The NestJS API runs on **Render** (free web service). Postgres +
Auth + the daily reminder cron all live on **Supabase** (ap-south-1 / Mumbai).
There is **no Redis and no background worker** — the API sends email directly via
Resend, and Supabase `pg_cron` triggers the daily reminder scan.

```
 Browser ──▶ Firebase App Hosting (apps/web, Next.js SSR on Cloud Run)
                │  /api/* rewrite + server-component apiFetch → API_URL
                ▼
            Render: asan-api (NestJS) ──▶ Supabase Postgres
                │                     └──▶ Resend (email, direct)
                ▲
   Supabase pg_cron ──POST /api/reminders/scan (x-cron-secret)──┘   02:30 UTC = 08:00 IST
```

---

## Prerequisites

- The `main` branch is pushed to `github.com/kalyan1421/asan-lead-to-delivery`.
- A Render account and a Firebase project (on the **Blaze** plan — App Hosting
  requires it; Cloud Run's free tier keeps internal-use traffic at ~$0), both
  connected to that GitHub repo.
- Supabase project credentials: `DATABASE_URL`, `DIRECT_URL`, `SUPABASE_URL`,
  `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
- A `RESEND_API_KEY` (for reminder / notification emails).

> **Order matters:** deploy the **API on Render first** so you have its public URL,
> then deploy the **frontend on Firebase** (it needs the API URL), then come back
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
   | `WEB_URL` | leave as `http://localhost:3000` for now; update to the Firebase domain after Part 2 (used in reminder-email links) |
   | `CORS_ORIGINS` | leave as `http://localhost:3000` for now; update after Part 2 |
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

## Part 2 — Frontend on Firebase App Hosting

1. Firebase Console → your project (on the **Blaze** plan) → **App Hosting → Get started**.
2. **Connect** the GitHub repo `kalyan1421/asan-lead-to-delivery`, live branch `main`.
3. Set **Root directory** = `apps/web`. Pick region **`asia-southeast1`** (Singapore,
   nearest to the Render API so SSR → API calls stay fast).
4. Edit [`apps/web/apphosting.yaml`](apps/web/apphosting.yaml) and replace the
   placeholder values, then push (App Hosting reads config from the repo):

   | Var | Value | Availability |
   |-----|-------|--------------|
   | `NEXT_PUBLIC_SUPABASE_URL` | `https://<ref>.supabase.co` | BUILD + RUNTIME |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon/publishable key | BUILD + RUNTIME |
   | `API_URL` | Render API root **without** `/api`, e.g. `https://asan-api.onrender.com` | RUNTIME |

5. App Hosting builds and deploys on every push to `main`. Copy the domain, e.g.
   `https://asan-web--<project-id>.asia-southeast1.hosted.app`.

> `API_URL` is the API **root**. The app appends `/api` itself (server calls in
> `src/lib/api.ts`, and the `/api/*` rewrite in `next.config.mjs`).

---

## Part 3 — Wire everything together

1. In Render → `asan-api` → **Environment**, set both to the Firebase domain:
   ```
   CORS_ORIGINS = https://asan-web--<project-id>.asia-southeast1.hosted.app
   WEB_URL      = https://asan-web--<project-id>.asia-southeast1.hosted.app
   ```
   (Comma-separate `CORS_ORIGINS` to allow more than one, e.g. a custom domain.)
   Save — the API redeploys.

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

Both platforms **auto-deploy on push to `main`** (Render `autoDeploy: true`;
Firebase App Hosting's GitHub integration). To change API infra (plan, env
wiring), edit [`render.yaml`](render.yaml) and push — Render re-syncs the blueprint.
To change frontend build/runtime config, edit [`apps/web/apphosting.yaml`](apps/web/apphosting.yaml)
and push.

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

---

> **Note:** `apps/worker` (the old BullMQ reminders worker) is no longer deployed —
> its logic now lives in the API (`POST /api/reminders/scan`, triggered by pg_cron).
> The folder is kept for reference but is not part of the deployment.
