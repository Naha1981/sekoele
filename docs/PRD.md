# Product Requirements Document (PRD) — Lesotho MSME Intelligence Platform

Working name: Sekoele — "revival / awakening" (Sesotho)
Version: 1.0 · Status: Draft for stakeholder review · Last updated: July 2026

(Full content as provided by the founder — see project chat history for the
canonical source. Summarized here for repo reference; keep the original
docs as the source of truth.)

## 1. Executive Summary

Sekoele is a white-label, AI-powered MSME intelligence platform sold to
institutions (UNDP, Standard Lesotho Bank, LNDC, FinMark Trust, Ministry of
Agriculture) that run MSME/supplier development programs like LSDP — not to
individual farmers. One contract onboards hundreds of beneficiaries. First
vertical: broiler poultry; architecture extends to agriculture, textiles,
construction, tourism, mining suppliers.

## 2. Problem Statement

- **Program operators**: 20–40% of staff time on manual reporting; lose
  visibility on beneficiaries after training ends; fragmented spreadsheets;
  manual market linkage.
- **MSMEs/farmers**: no affordable record-keeping tools; no structured path
  to loan readiness; no reliable price/demand info; English-only tools;
  WhatsApp is the cheapest channel.
- **Financiers**: manual/slow/costly small-ticket loan assessment; no
  verifiable transaction history for informal MSMEs.

## 3. Goals (v1)

1. Sign 1 anchor institutional deployment (≥200 beneficiaries).
2. Live M&E dashboard cutting report-prep time ≥50%.
3. WhatsApp-first business assistant, Sesotho + English.
4. Bank-consumable readiness profiles for ≥50 MSMEs.
5. Multi-tenant from day one — tenant #2 onboards via configuration only.

## 4. Non-Goals (v1)

No direct lending/payments, no logistics fleet, no consumer marketplace app,
no verticals beyond poultry/agriculture in go-to-market, no native mobile
apps (WhatsApp + responsive web only).

## 5. Module Map

- **Module A — Beneficiary Registry & M&E**: registration, configurable KPI
  framework, WhatsApp micro-surveys, live dashboard, one-click donor report
  export.
- **Module B — WhatsApp AI Business Assistant**: Sesotho+English chat,
  poultry knowledge base, chat-based record-keeping, reminders, profit
  calculator.
- **Module C — Market Linkage**: verified supplier directory, off-taker
  demand board, AI matching.
- **Module D — Finance Readiness**: auto financial profile, transparent
  rule-based readiness score, bankable profile export.

## 6. Technical Overview

Next.js (App Router) + TypeScript + Tailwind · Postgres (Neon) + Drizzle,
row-level tenant scoping · Better Auth · WhatsApp Business Cloud API (this
repo uses **Evolution API** per founder's existing infra) · AI SDK /
gateway-routed LLMs with RAG over a curated poultry knowledge base · Vercel +
managed Postgres, zero-ops for a solo founder.

Architecture principles: modular monolith, configuration over code, every
AI feature degrades gracefully to a non-AI fallback.

## 7. Success Metrics (12 months)

2–3 institutional tenants · 500+ registered beneficiaries · ≥40% weekly
active · ≥50% report-prep time reduction · 100+ bankable profiles ·
2,000+/month transactions logged · all anchor tenants intend to renew.

## 8. Key Risks

Long institutional sales cycles (6–18mo) · WhatsApp API cost/policy changes
· Sesotho AI quality · low farmer digital literacy · data sensitivity (donor
+ financial data) · single-founder execution risk · credit scoring
liability (v1 score is "readiness," not a credit decision).
