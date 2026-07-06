# Deployment — Render (backend) + Vercel (frontend)

Backend (API + worker + Redis) runs on **Render** via the [`render.yaml`](render.yaml)
Blueprint. Frontend (Next.js) runs on **Vercel**. Database stays on **Supabase**
(ap-south-1 / Mumbai).

```
 Browser ──▶ Vercel (apps/web, Next.js)
                │  /api/* proxied via next.config rewrite → API_URL
                ▼
            Render: asan-api (NestJS) ──▶ Supabase Postgres
                │                     └──▶ asan-redis (BullMQ)
            Render: asan-worker ───────────┘ (reminders, 08:00 IST)
```

---

## Prerequisites

- The `main` branch is pushed to `github.com/kalyan1421/asan-lead-to-delivery`.
- A Render account and a Vercel account, each connected to that GitHub repo.
- Supabase project credentials (from your local `.env`): `DATABASE_URL`, `DIRECT_URL`,
  `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
- A `RESEND_API_KEY` (for reminder / notification emails).

> **Order matters:** deploy the **API on Render first** so you have its public URL,
> then deploy **Vercel** (it needs the API URL), then come back and set the API's
> `CORS_ORIGINS` to the Vercel URL.

---

## Part 1 — Backend on Render (Blueprint)

1. **New → Blueprint** in the Render dashboard. Select this repo; Render reads
   [`render.yaml`](render.yaml) and shows 3 resources: `asan-redis`, `asan-api`,
   `asan-worker`. Click **Apply**.

2. Render will prompt for every `sync: false` (secret) var. Fill them in:

   **Env group `asan-shared`** (used by API + worker):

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
   | `CORS_ORIGINS` | leave as `http://localhost:3000` for now; update after Vercel (Part 3) |
   | `SUPABASE_ANON_KEY` | anon/publishable key |
   | `SUPABASE_JWT_SECRET` | only if your project still uses the legacy HS256 secret — otherwise leave blank (JWKS is auto-derived from `SUPABASE_URL`) |

   `REDIS_URL`, `API_PORT`, `NODE_VERSION`, `EMAIL_FROM`, `TZ`, `REMINDER_CRON` are
   already wired by the blueprint — no action.

3. Let it build. The API's `startCommand` runs `prisma migrate deploy` + RLS on boot,
   so the schema is created automatically. Watch for a green **Live** status and a
   passing health check at `/api/health/ready`.

4. **First deploy only — seed the first ADMIN user.** Open the `asan-api` service →
   **Shell** and run:
   ```bash
   pnpm db:seed
   ```
   (Skip on later deploys — it's a one-time bootstrap.)

5. Copy the API URL, e.g. `https://asan-api.onrender.com`.

### Notes / cost
- `asan-api` and `asan-redis` are on **free** plans. Free web services **cold-start**
  (~30–60s) after 15 min idle, and free Key Value is 25 MB. Fine for internal use;
  bump `asan-api` to `starter` for production to remove cold starts.
- `asan-worker` is on **`starter`** (~$7/mo) — Render has **no free tier for
  background workers**. If you want to defer the worker, remove that service block
  from `render.yaml` (reminder emails just won't run).

---

## Part 2 — Frontend on Vercel

1. **Add New → Project**, import the same repo.
2. Set **Root Directory** = `apps/web`. Framework preset auto-detects **Next.js**.
   Leave build/install commands on default (Vercel handles the pnpm workspace).
3. **Environment Variables:**

   | Key | Value |
   |-----|-------|
   | `NEXT_PUBLIC_SUPABASE_URL` | `https://<ref>.supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon/publishable key |
   | `API_URL` | the Render API root **without** `/api`, e.g. `https://asan-api.onrender.com` |

4. **Deploy.** Copy the production URL, e.g. `https://asan-lead-to-delivery.vercel.app`.

> `API_URL` is the API **root**. The app appends `/api` itself (server calls in
> `lib/api.ts`, and the `/api/*` rewrite in `next.config.mjs`).

---

## Part 3 — Wire the two together

1. In Render → `asan-api` → **Environment**, set:
   ```
   CORS_ORIGINS = https://<your-vercel-domain>.vercel.app
   ```
   (Comma-separate to allow more than one, e.g. a custom domain + preview.)
   Save — the API redeploys.

2. In **Supabase → Authentication → URL Configuration**, add the Vercel URL to
   **Site URL** / **Redirect URLs** so login redirects work.

3. Smoke test:
   ```bash
   curl -fsS https://asan-api.onrender.com/api/health/ready      # {"status":"ok","db":"up"}
   ```
   Then open the Vercel URL, log in, and confirm the dashboard loads leads.

---

## Redeploys

Both platforms **auto-deploy on push to `main`** (`autoDeploy: true` in the blueprint;
Vercel's Git integration by default). To change infra (plans, services, env wiring),
edit [`render.yaml`](render.yaml) and push — Render re-syncs the blueprint.

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| API 5xx on boot / migrate errors | `DIRECT_URL` wrong or missing — migrations use it |
| Worker crash-looping | `REDIS_URL` unset, or Key Value not on `noeviction` policy |
| Login works but API calls 401 | `SUPABASE_URL` mismatch, or missing `SUPABASE_JWT_SECRET` on a legacy project |
| Browser CORS error | `CORS_ORIGINS` doesn't exactly match the Vercel origin (scheme + host) |
| First deploy — can't log in | `pnpm db:seed` not run yet (Part 1, step 4) |
