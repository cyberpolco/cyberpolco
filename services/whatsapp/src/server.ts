import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage } from "node:http";
import { DatabaseSync } from "node:sqlite";
import QRCode from "qrcode";
import { Outbox, type Report } from "./outbox.ts";
import { WhatsApp } from "./whatsapp.ts";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

const SECRET = required("WHATSAPP_GATEWAY_SECRET");
const CALLBACK_URL = required("CALLBACK_URL");
const DATA_DIR = process.env.DATA_DIR ?? "/data";
const PORT = Number(process.env.PORT ?? 8080);

const SEND_EVERY_MS = 5_000;
const REPORT_EVERY_MS = 3_000;
const PHONE = /^\+\d{10,15}$/;
const MAX_REQUEST_BYTES = 10_000;

const outbox = new Outbox(new DatabaseSync(`${DATA_DIR}/outbox.db`));
const whatsapp = new WhatsApp(`${DATA_DIR}/session.db`, {
  onStop: (phone, chat) => outbox.report({ type: "stop", phone }, chat),
  onDisconnected: () => outbox.report({ type: "disconnected" }),
  sentBody: (waId) => outbox.sentBody(waId),
});

/** Signed so the site can tell it's us: see lib/messaging/signature.ts there. */
async function postReport(report: Report): Promise<{ reply?: string | null }> {
  const body = JSON.stringify(report);
  const timestamp = String(Date.now());
  const res = await fetch(CALLBACK_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Gateway-Timestamp": timestamp,
      "X-Gateway-Signature": createHmac("sha256", SECRET).update(`${timestamp}.${body}`).digest("hex"),
    },
    body,
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`the site answered ${res.status}`);
  return (await res.json()) as { reply?: string | null };
}

/** Runs one round after another, never two at once. */
function repeat(name: string, everyMs: number, round: () => Promise<void>): void {
  const next = () =>
    setTimeout(async () => {
      try {
        await round();
      } catch (err) {
        console.error(`${name} failed:`, err instanceof Error ? err.message : "unknown error");
      }
      next();
    }, everyMs);
  next();
}

function isAuthorized(req: IncomingMessage): boolean {
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(req.headers.authorization ?? ""), hash(`Bearer ${SECRET}`));
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (body.length > MAX_REQUEST_BYTES) return null;
  }
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

async function handle(req: IncomingMessage): Promise<{ status: number; body: unknown }> {
  const route = `${req.method} ${req.url}`;
  if (route === "GET /health") return { status: 200, body: { ok: true } };
  if (!isAuthorized(req)) return { status: 401, body: { error: "Unauthorized" } };

  if (route === "GET /status") {
    const { connected, phone, qr } = whatsapp.status();
    return {
      status: 200,
      body: { connected, phone, qr: qr ? await QRCode.toDataURL(qr, { width: 264 }) : null, ...outbox.counts() },
    };
  }
  if (route === "POST /logout") {
    await whatsapp.unlink();
    return { status: 200, body: { ok: true } };
  }
  if (route === "POST /check") {
    const { phone } = ((await readJson(req)) ?? {}) as Record<string, unknown>;
    if (typeof phone !== "string" || !PHONE.test(phone)) return { status: 400, body: { error: "Invalid number" } };
    if (!whatsapp.canSend()) return { status: 503, body: { error: "Not connected" } };
    return { status: 200, body: { exists: await whatsapp.exists(phone) } };
  }
  if (route === "POST /send") {
    const { id, to, body } = ((await readJson(req)) ?? {}) as Record<string, unknown>;
    if (typeof id !== "string" || typeof to !== "string" || typeof body !== "string" || !PHONE.test(to) || !body) {
      return { status: 400, body: { error: "Invalid message" } };
    }
    // A short drop is fine, the message waits. Without a linked phone it never goes out.
    if (!whatsapp.status().linked) return { status: 503, body: { error: "Not linked" } };
    outbox.add({ id, to, body });
    return { status: 202, body: { ok: true } };
  }
  return { status: 404, body: { error: "Not found" } };
}

const server = createServer(async (req, res) => {
  let result: { status: number; body: unknown };
  try {
    result = await handle(req);
  } catch (err) {
    console.error("Request failed:", err instanceof Error ? err.message : "unknown error");
    result = { status: 500, body: { error: "Internal error" } };
  }
  res.writeHead(result.status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(result.body));
});

await whatsapp.start();
server.listen(PORT, "0.0.0.0", () => console.log(`Listening on ${PORT}`));

repeat("Sending", SEND_EVERY_MS, async () => {
  if (whatsapp.canSend()) await outbox.sendNext((message, sending) => whatsapp.send(message, sending));
  else outbox.expire();
});
repeat("Reporting", REPORT_EVERY_MS, () =>
  outbox.deliverReports(postReport, (chat, text) => whatsapp.reply(chat, text))
);

process.on("SIGTERM", async () => {
  server.close();
  await whatsapp.stop().catch(() => {});
  process.exit(0);
});
