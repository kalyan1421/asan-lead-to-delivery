# Asan Lead-to-Delivery — Build Plan

> Implementation plan derived from **Lead-to-Delivery Platform TDD v1.0**.
> Living document — update the status boxes as phases land.

**Prepared for:** Asan Innovators (AK)
**Repo:** `asan-lead-to-delivery` (pnpm monorepo)
**Stack:** NestJS (modular monolith) · Next.js (App Router) · Supabase Postgres/Auth/RLS · Prisma · Redis + BullMQ · Resend

---

## 0. Locked decisions (2026-07-03)

| Decision | Choice | Rationale |
|---|---|---|
| Repo layout | pnpm monorepo: `apps/api`, `apps/web`, `apps/worker` | Mirrors prime-tracker conventions the team already runs. Worker split per TDD §2. |
| Data + auth | **Prisma** (schema + business logic) + **Supabase Auth** (email/password), JWT verified via JWKS in NestJS | Team-familiar; RLS added as defense-in-depth so Phase-4 client access is config, not rewrite. |
| RLS | Enabled day 1 via `prisma/rls/*.sql`; app writes go through Prisma (service role), future client reads through `supabase-js` under RLS | TDD §9 security requirement. |
| Email | **Resend**, behind a `NotificationChannel` interface | Simple, low-volume friendly, swappable. |
| Region | Supabase **ap-south-1** (Mumbai), DigitalOcean Mumbai | TDD §1/§9 low-latency India. |
| Timezone | `Asia/Kolkata`; reminder cron 08:00 IST | TDD §6.3. |

---

## 1. Architecture at a glance

```
apps/web (Next.js)  ──HTTP──▶  apps/api (NestJS REST)  ──▶  Supabase Postgres (Prisma + RLS)
       │                              │                        Supabase Storage (creatives, SOW .docx)
       │                              └──enqueue──▶ Redis / BullMQ
       └── Supabase Auth (browser)                     │
                                          apps/worker (BullMQ processors + cron)
                                                 ├─ reminder engine (daily 08:00 IST)
                                                 ├─ report aggregation
                                                 └─ notifier (in-app row + Resend email)
```

Two deployable Node services share one Redis: **api** (requests) and **worker** (scheduled jobs). Web is a third deploy (Next.js).

---

## 2. Module map (NestJS — one module per domain)

| Module | Phase | Responsibility |
|---|---|---|
| `config` | 0 | Typed env loading + validation |
| `prisma` | 0 | PrismaService lifecycle |
| `auth` | 0 | Supabase JWT guard (JWKS), `@Roles()` + guard, permission matrix, `@CurrentUser()` |
| `users` | 0 | Team members + roles; JIT-link Supabase auth_id by email |
| `health` | 0 | Liveness/readiness |
| `leads` | 1 | Capture, routing, pipeline, status transitions |
| `followups` | 1 | Append-only timeline; drives `next_action_date` |
| `reminders` | 1 | BullMQ scheduling + due/overdue queries |
| `notifications` | 1 | In-app rows + Resend email (channel interface) |
| `reports` | 1 | Daily/weekly/monthly aggregation |
| `clients` | 2 | Converted clients |
| `deals` | 2 | Deal + SOW amount + quotation status |
| `sow` | 2 | `docx` generation → Supabase Storage |
| `delivery-tech` | 3 | tech_projects |
| `delivery-dm` | 3 | dm_engagements, social_accounts |
| `calendar` | 3 | content calendar entries |

---

## 3. Data model (Prisma) — implemented in Phase 0

All tables carry `id uuid` (default `gen_random_uuid()`), `createdAt`, `updatedAt`.

`User · Lead · Followup · Client · Deal · TechProject · DmEngagement · SocialAccount · CalendarEntry · SowDoc · Reminder · Notification`

Enums: `UserRole, LeadTrack, LeadStatus, LeadTemperature, FollowupChannel, DealType, QuotationStatus, DealStatus, CalendarStatus, ReminderEntityType, ReminderStatus`.

Full schema: [`apps/api/prisma/schema.prisma`](apps/api/prisma/schema.prisma). Single shared model connects every stage so data entered once flows to delivery (TDD §1).

---

## 4. Permission matrix (TDD §7 — enforced server-side)

Source of truth: [`apps/api/src/auth/permissions.ts`](apps/api/src/auth/permissions.ts). Guard reads `user.role` and checks per-route `@Roles()`. Web hides nav by role but the API is the enforcement boundary.

| Role | Leads | Follow-ups | Convert/SOW | Tech | DM | Calendar | Reports | Admin |
|------|-------|-----------|-------------|------|----|----------|---------|-------|
| ADMIN | all | all | all | all | all | all | all | ✅ |
| LEAD_MANAGER | all | all | ✅ | view | view | — | view | — |
| AD_MANAGER | assigned | assigned | — | — | ✅ ads | view | own | — |
| SOCIAL_HANDLER | assigned | assigned | — | — | ✅ social | ✅ | own | — |
| CREATIVE | — | — | — | — | view briefs | ✅ status | — | — |

---

## 5. Phase plan & status

| Phase | Scope | Status |
|-------|-------|--------|
| **0 — Spine** | Monorepo, schema, Supabase Auth guard, roles + permission matrix, users, health, RLS scaffolding | ✅ Done |
| **1 — Lead Core** | Leads CRUD + routing, follow-up log, pipeline board, reminder engine, notifications, basic reports → **go-live MVP** | ✅ Done |
| **2 — Conversion** | Convert-to-client, deals, SOW `.docx` generation, quotation status | ✅ Done |
| **3 — Delivery** | tech_projects, dm_engagements, social_accounts, content calendar, creative tracker | ✅ Done |
| **4 — Reports+ & Client Access** | PDF/Excel export, then RLS-backed client read-only login | ✅ Done |

---

## 6. Phase 0 deliverables (this session)

- [x] pnpm workspace + root scripts, shared tsconfig, `.gitignore`, env templates
- [x] `apps/api` NestJS app: config, Prisma, health
- [x] Full Prisma schema (12 models + 11 enums) + seed (first admin, sample team)
- [x] Auth: Supabase JWT verification (JWKS + HS256 fallback), `@Roles()`/`RolesGuard`, `@CurrentUser()`, `@Public()`, permission matrix
- [x] `users` module: list/get/me, role + active management (ADMIN-gated), JIT auth_id linking
- [x] RLS SQL (enable + baseline policies) ready to apply
- [x] `apps/web` Next.js: Supabase browser/server clients, `/login`, protected `(app)` shell, role-aware nav, dashboard placeholder, auth middleware
- [x] `apps/worker` BullMQ bootstrap (queue connection + heartbeat; processors land in Phase 1)

## 6b. Phase 1 deliverables (Lead Core MVP — complete)

**API** (`apps/api`)
- `leads` — CRUD, role-scoped (ADMIN/LEAD_MANAGER all · AD_MANAGER/SOCIAL_HANDLER own · CREATIVE none), filters (status/track/temperature/owner/search/due), `/leads/board` (pipeline), `/leads/stats` (dashboard), status change + reassign (notifies owner)
- `followups` — append-only timeline; each follow-up's `nextActionDate` syncs to the lead (drives reminders)
- `notifications` — in-app rows + email enqueue; list/unread-count/read/read-all
- `reminders` — `/reminders/mine`, mark-done (rows generated by the worker)
- `reports` — `/reports/leads`: funnel by status/track/source + 8-week new-vs-converted trend
- `common/queue` — BullMQ producer (API enqueues email jobs; fails soft if Redis down)

**Worker** (`apps/worker`)
- Daily cron (08:00 IST) → reminder scan: every active lead with `nextActionDate <= today` → Reminder row (deduped per due-date) + in-app notification + email to owner
- `notifications` queue processor → sends email via Resend (dev-logs when no API key)

**Web** (`apps/web`)
- `/leads` list (filters + search + create modal), `/leads/board` pipeline, `/leads/[id]` detail with status control + follow-up timeline + logging
- `/dashboard` live stats (due/overdue/new/converted) + my-reminders + by-status
- `/reports` funnel + trend bars + track/source breakdowns
- Notification bell (30s poll) in the app shell

**Verified:** API `nest build` ✓ · worker `tsc` ✓ · web `tsc` ✓ · web `next build` ✓ (9 routes).

## 6c. Phase 2 deliverables (Conversion — complete)

**API**
- `clients` — convert lead → client (+ optional first deal, flips lead to CONVERTED, in a transaction), list/get/update
- `deals` — CRUD, `/quotation` + `/status` transitions, per-client listing
- `sow` — versioned SOW `.docx` generation via `docx`, stored in Supabase Storage (service-role), signed-URL download; auto-sets quotation to SENT on first generate
- `common/storage` — Supabase Storage wrapper (lazy bucket create, signed URLs)

**Web**
- Convert-to-client modal on the lead detail page (prefilled, optional deal)
- `/clients` list, `/clients/[id]` (client info + deals + per-deal quotation/status controls + Generate SOW + versioned download)
- `/deals` overview (open-pipeline value, quotation/status at a glance)

**Verified:** API `nest build` ✓ · SOW generator emits a valid `.docx` (ZIP magic OK) ✓ · web `tsc` ✓ · `next build` ✓ (12 routes). Storage upload requires the live Supabase project.

> **Env note:** Supabase project `otbdjrexiscbxqlcnnvx` is wired in (URL + anon + service_role + JWKS confirmed ES256). Still needs the **DB password** in `DATABASE_URL`/`DIRECT_URL` before migrations/runtime.

## 6d. Phase 3 deliverables (Delivery — complete)

**API**
- `delivery-tech` — TechProject per TECH deal: stack tags, JSON milestones (add/toggle, server-assigned ids), status. ADMIN write, LEAD_MANAGER read.
- `delivery-dm` — DmEngagement per DIGITAL_MARKETING deal: service flags, budgets, ad-account ids; nested `social-accounts` CRUD. ADMIN/AD_MANAGER/SOCIAL_HANDLER write, CREATIVE/LEAD_MANAGER read.
- `calendar` — CalendarEntry CRUD + `/status` move (CREATIVE can move status only); filter by engagement/assignee/status/date range.
- All role scoping per TDD §7.

**Web**
- Deal card **Delivery** section (client detail): TECH → stack + milestones + status; DM → service toggles + social accounts + calendar link
- `/calendar` — content calendar kanban (4 status columns), per-post status move, creative links, new-post modal (Suspense-wrapped `useSearchParams`)
- `/delivery` — overview of tech projects (milestone progress, stack) + DM engagements (active services, counts)

**Verified:** API `nest build` ✓ · web `tsc` ✓ · `next build` ✓ (14 routes).

## 6e. Phase 4 deliverables (Reports+ & Client Access — complete)

**API**
- `reports` export — `/reports/leads/export.xlsx` (ExcelJS: Summary + Leads sheets) and `/reports/leads/export.pdf` (PDFKit, branded), role-scoped
- `portal` — read-only buyer portal for CLIENT role: `/portal/me` (own client + deals + SOWs), `/portal/sow/:id/download` (ownership-checked signed URL)
- `users` — `PATCH /users/:id/client` links a CLIENT user to a Client
- Schema: `User.clientId` + `UserRole.CLIENT`; RLS SQL ready for future direct client access

**Web**
- `/reports` — Export Excel / Export PDF buttons (authenticated blob download)
- `/portal` — client-facing engagements + document downloads; root redirect sends CLIENT → `/portal`, everyone else → `/dashboard`

**Verified:** API `nest build` ✓ · web `tsc` + `next build` ✓ (16 routes).

## 6f. Local run — VERIFIED (2026-07-03)
Booted the full stack against **local Postgres** (Supabase used only for auth):
- `prisma migrate dev` → 13 tables · `db:seed` → ADMIN + 4 sample team members
- **API** :4000 — `/api/health/ready` → `{db: up}`, all routes mapped, auth guard returns 401 unauth ✓
- **Worker** — connected to Redis, `notifications` + `reminders` queues ready, daily cron scheduled ✓
- **Web** :3000 — login page renders ✓
- Env: `apps/api/.env` + `apps/worker/.env` point to `postgresql://kalyan@localhost:5432/asan_lead_to_delivery`; Supabase pooler URI is commented in for the production switch.
- **To finish login test:** create a Supabase Auth user matching `ADMIN_EMAIL` (dashboard → Authentication → Users → Add user, auto-confirm), then sign in at http://localhost:3000/login — first login JIT-links the auth_id.

### Run it
```bash
cd asan-lead-to-delivery
pnpm install
# 1. Provision Supabase (ap-south-1) and fill apps/api/.env + apps/web/.env.local (see .env.example)
pnpm db:generate
pnpm db:migrate           # creates tables
pnpm db:rls               # applies RLS policies (optional in dev)
pnpm db:seed              # seeds first ADMIN by ADMIN_EMAIL
pnpm dev                  # api :4000 · web :3000 · worker
```

---

## 7. Open questions carried from TDD §10

| # | Question | Working answer |
|---|----------|----------------|
| 1 | Reuse exact Asan SOW clause set in generator? | **Yes** — wire existing template in Phase 2 (via `asan-deliverables` skill assets). |
| 2 | Content calendar: shared vs per-client? | **Per-engagement**, filterable into a master view (Phase 3). |
| 3 | Email provider | **Resend** (locked). |
| 4 | Phase 3 scope creep (DM delivery) | Ship Phase 1–2, use live, then build Phase 3. |

---

## 7b. Delivery service-line ownership (2026-07-04)

Who owns each digital-marketing delivery service line, and how it maps to the `delivery-dm` module's `DM_SERVICES` keys ([`lib/types.ts`](apps/web/src/lib/types.ts)).

| Service line | Owner | Status | DM_SERVICES key(s) |
|---|---|---|---|
| Google/Meta ads — Meta, Google, PMax, YouTube, GMB ads | Krishna | Staffed | `meta_ads`, `google_ads`, `pmax`, `youtube_ads` |
| Google My Business management | Krishna | Staffed | `gmb` |
| WhatsApp bulk messaging | Interns | Staffed (no named lead) | `whatsapp_sms` |
| Social media handling | Interns | Staffed (no named lead) | `social_handling` |
| SEO, AEO, GEO | Harikanth | Staffed | `seo`, `geo`, `aeo` |
| Content calendar & creatives ownership | *Unassigned* | **Gap** | Calendar module + `creatives_shoots` |
| Lead management & CEO dashboards | *De facto: Kalyan (ADMIN)* | **Gap** (no dedicated owner) | Leads, Reports modules |
| Influencer marketing | *Unassigned* | **Gap** — not modeled | No `DM_SERVICES` key yet |
| Video shooting | Bharath, Amr | Staffed | `creatives_shoots` |
| Creatives — posters & video editing | Anvesh, Swamy | Staffed | `creatives_shoots` |

**Known gaps:**
- No named owner for content-calendar/creatives coordination, lead-mgmt/CEO dashboards, or influencer marketing.
- "Interns" is a role, not a named individual — WhatsApp bulk and social handling have no single accountable person.
- Influencer marketing has no `DM_SERVICES` key — would need a schema addition if it's tracked per-engagement like the other lines.
- Role-fit: the `UserRole` enum (`ADMIN`, `LEAD_MANAGER`, `AD_MANAGER`, `SOCIAL_HANDLER`, `CREATIVE`, `CLIENT`) has no clean match for SEO/AEO/GEO — Harikanth is provisioned as `AD_MANAGER` as the closest fit, though that role's permission scope (TDD §7) is "ads," not organic search.

---

## 8. Non-functional (TDD §9)

Scale trivial (~5 leads/day) → single small droplet + Supabase starter. Business-hours availability, no HA. Supabase daily backups. RLS from day 1. Auth: Supabase email/password, role-based.
