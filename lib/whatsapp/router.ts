import "server-only";
import { db, schema } from "@/lib/db";

type RouteInput = {
  tenantId: string;
  beneficiary: typeof schema.beneficiaries.$inferSelect;
  session: typeof schema.whatsappSessions.$inferSelect;
  text: string;
};

const GREETING_RE = /^(hi|hello|lumela|dumela)\b/i;

// "sold 20 birds for 450" / "sale 20 for M450" — simple v1 pattern match.
// Full NLU/intent-classification (LLM-based) is Phase 2 P0 in plan.md;
// this rule-based layer handles the common case cheaply and falls back to
// the LLM for anything it doesn't recognize.
const SALE_RE =
  /(sold|thekisitse)\s+(\d+)\s*(birds|likhoho)?.*?(for|ka)\s*m?\s*(\d+(\.\d+)?)/i;
const EXPENSE_RE =
  /(spent|bought|reketse)\s+m?\s*(\d+(\.\d+)?)\s*(on|for|feela)?\s*(feed|vaccine|dijo|liokobatsi)?/i;

/**
 * Returns the text to send back to the beneficiary, or null to send nothing.
 *
 * This is a v1 skeleton: it handles greetings and simple structured sale/
 * expense logging deterministically (no AI, no hallucination risk), and
 * routes everything else to a tightly-scoped LLM fallback that refuses
 * unverified agronomy/medical advice rather than guessing — per the
 * "RAG-grounded answers only, human-escalation fallback" rule in plan.md.
 * The real poultry knowledge base (RAG over vetted agronomy content,
 * reviewed by a local expert) is Phase 2 P0 and is NOT implemented here yet.
 */
export async function routeMessage(input: RouteInput): Promise<string | null> {
  const { tenantId, beneficiary, text } = input;
  const trimmed = text.trim();

  if (GREETING_RE.test(trimmed)) {
    return `Lumela ${beneficiary.fullName.split(" ")[0]}! Ke khona ho u thusa ka: ho ngola thekiso (sale), ho ngola tšenyehelo (expense), kapa lipotso ka likhoho. / Hi ${beneficiary.fullName.split(" ")[0]}! I can help you log a sale, log an expense, or answer poultry questions.`;
  }

  const saleMatch = trimmed.match(SALE_RE);
  if (saleMatch) {
    const quantity = Number(saleMatch[2]);
    const amount = Number(saleMatch[5]);
    await db.insert(schema.transactions).values({
      tenantId,
      beneficiaryId: beneficiary.id,
      type: "sale",
      category: "bird_sale",
      amountMaloti: String(amount),
      quantity: String(quantity),
      unit: "birds",
      source: "whatsapp",
      rawMessage: trimmed,
    });
    return `Ke ngotse: u rekisitse likhoho tse ${quantity} ka M${amount}. Kea leboha! / Logged: sold ${quantity} birds for M${amount}. Thanks!`;
  }

  const expenseMatch = trimmed.match(EXPENSE_RE);
  if (expenseMatch) {
    const amount = Number(expenseMatch[2]);
    const category = /feed|dijo/i.test(trimmed) ? "feed" : "other";
    await db.insert(schema.transactions).values({
      tenantId,
      beneficiaryId: beneficiary.id,
      type: "expense",
      category,
      amountMaloti: String(amount),
      source: "whatsapp",
      rawMessage: trimmed,
    });
    return `Ke ngotse tšenyehelo ea M${amount}. Kea leboha! / Logged an expense of M${amount}. Thanks!`;
  }

  return await fallbackReply(trimmed, input.session.languagePref ?? "st");
}

/**
 * Tightly-scoped LLM fallback. Explicitly instructed to refuse and
 * escalate rather than fabricate agronomy/medical advice — the real
 * knowledge base isn't wired in yet.
 */
async function fallbackReply(text: string, lang: string): Promise<string> {
  if (!process.env.ANTHROPIC_API_KEY) {
    return lang === "st"
      ? "Ke amohetse molaetsa oa hau, empa ha ke e-s'o hlophisoe hantle ho araba. Mosebeletsi oa hau oa lebala o tla u nka pele."
      : "I received your message but I'm not fully set up to answer yet. Your field officer will follow up.";
  }

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 300,
        system: `You are a WhatsApp assistant for smallholder broiler poultry farmers in Lesotho, replying in the same mix of Sesotho/English the farmer used.
Rules:
- You have NO verified poultry knowledge base connected yet. For ANY question about disease symptoms, treatment, medication, or vaccination timing, do NOT guess or answer from general knowledge — instead say you're connecting them with a local agronomist/vet and that someone will follow up, in both Sesotho and English.
- You may answer general, low-stakes questions (e.g. how to log a sale, what the platform does) directly and briefly.
- Keep replies under 3 sentences, WhatsApp-appropriate.
- Never invent prices, program rules, or dates.`,
        messages: [{ role: "user", content: text }],
      }),
    });
    if (!res.ok) throw new Error(`Anthropic API ${res.status}`);
    const data = await res.json();
    const reply = data.content?.find(
      (b: { type: string }) => b.type === "text"
    )?.text;
    return (
      reply ??
      "Ke amohetse molaetsa oa hau. / I received your message. Someone will follow up."
    );
  } catch (err) {
    console.error("[whatsapp-router] fallback LLM call failed:", err);
    return "Ke amohetse molaetsa oa hau, 'me ho na le bothata ba tekheniki hajoale. / I received your message but hit a technical issue. Someone will follow up.";
  }
}
