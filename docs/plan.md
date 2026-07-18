# plan.md — Build & Delivery Plan (Sekoele)

Six-phase, demo-driven build plan for a solo founder. Full text lives in the
founder's original doc; summarized here for repo reference.

- **Phase 0 (Wk 1–4)** — Foundations & sales demo. ✅ **This repo.**
  Multi-tenant schema, auth, program dashboard shell, beneficiary registry +
  CSV import, seeded demo tenant, landing one-pager.
- **Phase 1 (Wk 5–8)** — M&E reporting engine. Configurable KPI framework
  UI, AI-drafted donor report generator (PDF/DOCX, every claim traceable to
  data), audit log.
- **Phase 2 (Wk 9–14)** — WhatsApp AI assistant via Evolution API. Intent
  routing, Sesotho+English, poultry RAG knowledge base, chat-based
  record-keeping, scheduled reminders.
- **Phase 3 (Wk 15–20)** — Pilot hardening. Offline-tolerant collection,
  consent management, white-labeling, monitoring, full tenant data export.
- **Phase 4 (Wk 21–26)** — Market linkage. Supplier directory, demand board,
  AI matching, outcome tracking.
- **Phase 5 (Wk 27–34)** — Finance readiness. Auto financial profiles,
  transparent rule-based score, bankable profile export, bank analyst view.
- **Phase 6 (Wk 35–40)** — Second tenant & vertical template. Onboarding
  runbook, vertical KPI/knowledge packs, cross-tenant admin console.

**Engineering conventions**: every table scoped by `tenant_id`, no
cross-tenant reads ever; RAG-grounded answers only for agronomy/health
topics with human-escalation fallback; all financial figures computed by
code, never by the LLM; per-tenant AI spend tracking with budget alerts.
