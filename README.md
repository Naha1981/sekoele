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

## What's built

**Phase 0**
- [x] Multi-tenant schema, auth + tenant guard, program dashboard shell,
      beneficiary registry (form + CSV import), seeded demo tenant, landing
      page.

**Phase 1**
- [x] Configurable KPI framework (define/list KPIs per program).
- [x] AI donor report generator (`/dashboard/reports`) — every number comes
      from a SQL aggregate (`lib/queries/reports.ts`); the AI
      (`lib/ai/narrative.ts`) only drafts the surrounding prose, grounded in
      that exact JSON, and is instructed never to invent figures. Outputs a
      formatted `.docx` via `docx` (docx-js).
- [x] Audit log viewer.

**Phase 2 (foundation only — not yet a full assistant)**
- [x] `lib/whatsapp/evolutionClient.ts` — the one module that talks to
      Evolution API (create instance, set webhook, send text, parse inbound
      payloads), per your standard wrapper pattern.
- [x] `app/api/webhooks/evolution/route.ts` — inbound webhook: verifies a
      shared secret, looks up the beneficiary by WhatsApp number, dedupes,
      logs every inbound/outbound message for audit, routes to
      `lib/whatsapp/router.ts`.
- [x] `lib/whatsapp/router.ts` — rule-based sale/expense logging (no AI,
      zero hallucination risk) + a tightly-scoped LLM fallback that
      **refuses and escalates** rather than guessing at agronomy/medical
      questions, since the real vetted knowledge base isn't wired in yet.
- [ ] **Not yet built**: the vetted poultry knowledge base (RAG), voice
      note input, scheduled reminders (APScheduler-equivalent — Vercel has
      no long-running process, so this needs a cron: Vercel Cron Jobs
      hitting a `/api/cron/reminders` route, or a scheduled GitHub Action).
- [ ] WhatsApp self-registration (currently: unknown numbers get a fallback
      message telling them to contact their field officer).

## Setting up WhatsApp (once you have Evolution API running)

1. Set `EVOLUTION_API_BASE_URL`, `EVOLUTION_API_KEY`, `EVOLUTION_INSTANCE_NAME`,
   `EVOLUTION_WEBHOOK_SECRET` in your env.
2. One-time setup (run once, e.g. via `npm run db:studio`'s SQL runner or a
   throwaway script — no admin UI for this yet):
   ```ts
   import { createInstance, setWebhook } from "@/lib/whatsapp/evolutionClient";
   await createInstance();
   await setWebhook(
     `https://your-app.vercel.app/api/webhooks/evolution?secret=${process.env.EVOLUTION_WEBHOOK_SECRET}`
   );
   ```
3. Scan the QR from `getQr()` to link the WhatsApp number.
4. Message the number from a phone whose number matches a seeded
   beneficiary's `phoneWhatsapp` — try "sold 20 birds for 450" or a
   Sesotho/English greeting.

## What's next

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
