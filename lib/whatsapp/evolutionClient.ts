import "server-only";

/**
 * Evolution API wrapper. Never call Evolution's REST API directly from
 * elsewhere in the app — always go through these functions.
 *
 * v1 assumption: one shared Evolution instance for the whole platform
 * (EVOLUTION_INSTANCE_NAME). If a tenant later needs its own WhatsApp
 * number, extend `send_text` / the webhook route to take an instance name
 * per tenant instead of reading the env var — the schema already supports
 * per-tenant session lookup, only the instance name is currently global.
 */

const BASE_URL = process.env.EVOLUTION_API_BASE_URL;
const API_KEY = process.env.EVOLUTION_API_KEY;
const INSTANCE = process.env.EVOLUTION_INSTANCE_NAME ?? "sekoele";

function assertConfigured() {
  if (!BASE_URL || !API_KEY) {
    throw new Error(
      "EVOLUTION_API_BASE_URL / EVOLUTION_API_KEY are not set. WhatsApp features are disabled until configured."
    );
  }
}

async function evoFetch(path: string, init?: RequestInit) {
  assertConfigured();
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      apikey: API_KEY!,
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(
      `Evolution API ${path} failed: ${res.status} ${res.statusText} ${body}`
    );
  }
  return res.json();
}

/** Register a new WhatsApp session (only needed once during setup). */
export async function createInstance(name = INSTANCE) {
  return evoFetch("/instance/create", {
    method: "POST",
    body: JSON.stringify({
      instanceName: name,
      qrcode: true,
      integration: "WHATSAPP-BAILEYS",
    }),
  });
}

/** Point Evolution's inbound events at our webhook route. */
export async function setWebhook(publicWebhookUrl: string, name = INSTANCE) {
  return evoFetch(`/webhook/set/${name}`, {
    method: "POST",
    body: JSON.stringify({
      url: publicWebhookUrl,
      webhook_by_events: true,
      webhook_base64: false,
      events: ["MESSAGES_UPSERT", "SEND_MESSAGE", "CONNECTION_UPDATE"],
    }),
  });
}

/** Fetch the pairing QR code (base64) to link a WhatsApp number. */
export async function getQr(name = INSTANCE) {
  return evoFetch(`/instance/connect/${name}`, { method: "GET" });
}

/** Check whether the instance is currently connected. */
export async function instanceStatus(name = INSTANCE) {
  return evoFetch(`/instance/connectionState/${name}`, { method: "GET" });
}

/**
 * Send a plain text WhatsApp message.
 * `number` should be digits only, country code, no "+" (e.g. "26658123456").
 */
export async function sendText(
  number: string,
  text: string,
  name = INSTANCE
) {
  const digitsOnly = number.replace(/^\+/, "");
  try {
    return await evoFetch(`/message/sendText/${name}`, {
      method: "POST",
      body: JSON.stringify({
        number: digitsOnly,
        textMessage: { text },
      }),
    });
  } catch (err) {
    // Never let a failed WhatsApp send crash the caller (e.g. a reminder
    // scheduler processing 200 beneficiaries) — log with enough context to
    // retry manually, and move on.
    console.error(
      `[evolution] send_text failed instance=${name} number=${digitsOnly}:`,
      err
    );
    throw err;
  }
}

/** Parsed shape of an inbound MESSAGES_UPSERT webhook event. */
export type InboundWhatsAppMessage = {
  instance: string;
  phoneNumber: string; // digits only, no @s.whatsapp.net suffix
  text: string;
  messageId: string;
  isFromBot: boolean;
  timestamp: number;
};

/**
 * Normalize a raw Evolution webhook payload into our internal shape.
 * Returns null if the payload isn't a text message we care about
 * (e.g. it's a group message, a media message, or the bot's own echo).
 */
export function parseInboundMessage(
  payload: unknown
): InboundWhatsAppMessage | null {
  const p = payload as {
    event?: string;
    instance?: string;
    data?: {
      key?: { remoteJid?: string; fromMe?: boolean; id?: string };
      message?: { conversation?: string };
      messageTimestamp?: number;
    };
  };

  if (p.event !== "messages.upsert") return null;

  const key = p.data?.key;
  if (!key?.remoteJid) return null;
  if (key.remoteJid.endsWith("@g.us")) return null; // ignore group chats
  if (key.fromMe) return null; // ignore the bot's own echoed messages

  const text = p.data?.message?.conversation;
  if (!text) return null; // media message or unsupported type — skip for now

  return {
    instance: p.instance ?? INSTANCE,
    phoneNumber: key.remoteJid.split("@")[0],
    text,
    messageId: key.id ?? crypto.randomUUID(),
    isFromBot: false,
    timestamp: p.data?.messageTimestamp ?? Math.floor(Date.now() / 1000),
  };
}
