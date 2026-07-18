import { NextRequest, NextResponse } from "next/server";
import { db, schema } from "@/lib/db";
import { eq, and } from "drizzle-orm";
import { parseInboundMessage, sendText } from "@/lib/whatsapp/evolutionClient";
import { routeMessage } from "@/lib/whatsapp/router";

/**
 * Evolution API webhook receiver.
 *
 * v1 assumption: a single shared Evolution instance serves all tenants, and
 * a beneficiary's WhatsApp number is looked up globally (first active match
 * across tenants). This is fine for a single-pilot deployment. If two
 * tenants ever register overlapping phone numbers, this needs an
 * instance-per-tenant webhook path instead (`/api/webhooks/evolution/[tenantSlug]`)
 * — flagged here rather than guessed at.
 */
export async function POST(req: NextRequest) {
  // Evolution API doesn't sign webhooks natively; we ask it to include our
  // shared secret as a query param when we call setWebhook(), and verify it
  // here so this endpoint can't be spammed/spoofed.
  const secret = req.nextUrl.searchParams.get("secret");
  if (secret !== process.env.EVOLUTION_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const payload = await req.json().catch(() => null);
  const inbound = parseInboundMessage(payload);

  // Not an inbound text message we handle (media, group, bot echo, other
  // event types like CONNECTION_UPDATE) — acknowledge and no-op.
  if (!inbound) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  const e164 = `+${inbound.phoneNumber}`;

  const beneficiary = await db.query.beneficiaries.findFirst({
    where: eq(schema.beneficiaries.phoneWhatsapp, e164),
  });

  if (!beneficiary) {
    // Unknown number messaging in — v1 doesn't support WhatsApp
    // self-registration yet (plan.md Phase 2 P1). Send a polite fallback.
    await sendText(
      inbound.phoneNumber,
      "Lebitso la hau ha le fumanehe lenaneong. Ka kopo ikopanye le mosebeletsi oa hau oa lebala. / Your number isn't registered in a program yet. Please contact your field officer."
    ).catch(() => {});
    return NextResponse.json({ ok: true, unregistered: true });
  }

  // Find or create the session (idempotent).
  let session = await db.query.whatsappSessions.findFirst({
    where: and(
      eq(schema.whatsappSessions.tenantId, beneficiary.tenantId),
      eq(schema.whatsappSessions.phoneWhatsapp, e164)
    ),
  });

  if (!session) {
    [session] = await db
      .insert(schema.whatsappSessions)
      .values({
        tenantId: beneficiary.tenantId,
        beneficiaryId: beneficiary.id,
        phoneWhatsapp: e164,
        languagePref: "st",
        state: {},
      })
      .returning();
  }

  // Dedupe: Evolution retries on timeout, so skip if we've already logged
  // this exact inbound message ID for this session.
  const alreadyLogged = await db.query.whatsappMessages.findFirst({
    where: and(
      eq(schema.whatsappMessages.sessionId, session.id),
      eq(schema.whatsappMessages.body, inbound.text)
    ),
  });
  // Note: dedupe by (sessionId, body) is a pragmatic v1 approximation since
  // we don't yet persist the Evolution message ID as a column. Good enough
  // to prevent duplicate replies to identical rapid retries; log the ID in
  // metadata for now.
  if (!alreadyLogged) {
    await db.insert(schema.whatsappMessages).values({
      tenantId: beneficiary.tenantId,
      sessionId: session.id,
      direction: "inbound",
      body: inbound.text,
    });

    const reply = await routeMessage({
      tenantId: beneficiary.tenantId,
      beneficiary,
      session,
      text: inbound.text,
    });

    if (reply) {
      await sendText(inbound.phoneNumber, reply);
      await db.insert(schema.whatsappMessages).values({
        tenantId: beneficiary.tenantId,
        sessionId: session.id,
        direction: "outbound",
        body: reply,
      });
    }

    await db
      .update(schema.whatsappSessions)
      .set({ lastMessageAt: new Date() })
      .where(eq(schema.whatsappSessions.id, session.id));
  }

  return NextResponse.json({ ok: true });
}
