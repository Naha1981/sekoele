# Sekoele — Lesotho MSME Intelligence Platform

Phase 0 scaffold: multi-tenant beneficiary registry, M&E foundations, auth,
and a sales-demo landing page. See `PRD.md` / `plan.md` / `execution.md`
(your originals) for the full roadmap — this repo currently implements
**Phase 0** of `plan.md`.

## Stack

- **Next.js 15 (App Router) + TypeScript + Tailwind v4** — one app, deployed
  entirely to Vercel (frontend + API routes = your backend, no separate
  server needed).
- **Neon Postgres (free tier) + Drizzle ORM** — multi-tenant relational core,
  every table scoped by `tenant_id`.
- **Better Auth** — email/password, role-based (`platform_admin`,
  `program_manager`, `field_officer`, `analyst`).
- **Evolution API** — WhatsApp integration (Phase 2, not yet wired — schema
  and webhook route are stubbed and ready).

## Why no separate Render backend

The original PRD specifies Next.js App Router as the *entire* backend
(server components + API routes run as Vercel serverless functions). That
keeps this to one deployable, one bill (both free), and one codebase. If a
later phase needs a long-running Python service (e.g. a heavier ML scoring
job), that's the moment to add a Render service — not before.

## Local setup

```bash
npm install
cp .env.example .env.local   # fill in DATABASE_URL, BETTER_AUTH_SECRET, etc.
npm run db:push              # push schema to your Neon database (dev)
npm run db:seed              # seed the "LSDP Broiler Programme (Demo)" tenant
npm run dev
```

Visit `http://localhost:3000`. To sign in you need a user row with a
matching Better Auth account — see "Creating your first admin user" below.

## Creating your first admin user

Better Auth's `emailAndPassword` sign-up isn't exposed on a public page yet
(field officers are provisioned by program managers, not self-serve). For
now, bootstrap your first `program_manager` account by calling Better Auth's
sign-up endpoint directly, then set `tenantId` + `role` on the `users` row:

```bash
curl -X POST http://localhost:3000/api/auth/sign-up/email \
  -H "Content-Type: application/json" \
  -d '{"email":"you@example.com","password":"changeme123","name":"Your Name"}'
```

Then, in `npm run db:studio`, open the `user` table Better Auth created and
set `tenantId` to your seeded demo tenant's id (`lsdp-demo`) and `role` to
`program_manager`.

## Deployment (all free tier)

1. **Neon**: create a project → copy the *pooled* connection string into
   `DATABASE_URL`.
2. **Vercel**: import this repo → set env vars from `.env.example` → deploy.
   Set `NEXT_PUBLIC_APP_URL` to your Vercel URL once assigned, redeploy.
3. **Evolution API**: point your existing instance's webhook at
   `https://your-app.vercel.app/api/webhooks/whatsapp` once Phase 2 lands.

## What's built (Phase 0)

- [x] Multi-tenant schema: tenants, programs, users, beneficiaries,
      kpi_definitions, kpi_records, transactions, whatsapp_sessions/messages,
      audit_logs.
- [x] Auth (Better Auth) with role + tenant scoping enforced server-side via
      `lib/auth/guard.ts` — every query goes through `requireAuth()` +
      `requireTenantId()`, no query is ever tenant-unscoped.
- [x] Program dashboard shell: enrollment stats, transaction totals,
      geographic distribution.
- [x] Beneficiary registry: web form + CSV bulk import + list view.
- [x] Seeded demo tenant ("LSDP Broiler Programme") with 8 weeks of
      realistic sample data across 12 beneficiaries.
- [x] Landing one-pager for sharing with contacts.

## What's next (Phase 1 per plan.md)

- Configurable KPI framework UI (currently seed-only).
- AI-drafted donor report generator (PDF/DOCX), every claim traceable to
  data — this is the feature institutions pay for first.
- Audit log viewer.

## Repo structure

```
app/
  page.tsx                        # landing one-pager
  login/                          # sign-in
  dashboard/                      # program manager / field officer views
  api/
    auth/[...all]/                # Better Auth handler
    beneficiaries/                # CRUD + CSV import
lib/
  db/
    schema.ts                     # multi-tenant Drizzle schema
    seed/                         # demo tenant seed script
  auth/
    index.ts                      # Better Auth server config
    client.ts                     # React hooks
    guard.ts                      # requireAuth/requireTenantId — read this first
  queries/
    dashboard.ts                  # tenant-scoped read queries
```
