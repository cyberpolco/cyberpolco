import { z } from "zod";
import { callWhatsappGateway, whatsappConfigured } from "./text-message";

const statusSchema = z.object({
  connected: z.boolean(),
  phone: z.string().nullable(),
  // PNG as a data: URL, only while waiting for the phone to be linked.
  qr: z.string().startsWith("data:image/png;base64,").nullable(),
  queued: z.number(),
  sentToday: z.number(),
});

export type GatewayStatus =
  | { state: "not_configured" }
  | { state: "unreachable" }
  | { state: "connected"; phone: string | null; queued: number; sentToday: number }
  | { state: "linking"; qr: string | null };

export async function getGatewayStatus(): Promise<GatewayStatus> {
  if (!whatsappConfigured()) return { state: "not_configured" };
  try {
    const res = await callWhatsappGateway("/status");
    if (!res.ok) return { state: "unreachable" };
    const s = statusSchema.parse(await res.json());
    return s.connected
      ? { state: "connected", phone: s.phone, queued: s.queued, sentToday: s.sentToday }
      : { state: "linking", qr: s.qr };
  } catch (err) {
    console.error("WhatsApp service status check failed:", err);
    return { state: "unreachable" };
  }
}
