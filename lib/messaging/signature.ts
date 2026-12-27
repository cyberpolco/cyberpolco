import crypto from "crypto";

const MAX_AGE_MS = 5 * 60_000;

/** What services/whatsapp signs its reports with: HMAC-SHA256 of "<timestamp>.<body>". */
export function signGatewayReport(timestamp: string, body: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
}

/** False without a configured secret, for a wrong signature or an old report. */
export function isValidGatewayReport(headers: Headers, body: string, now: Date): boolean {
  const secret = process.env.WHATSAPP_GATEWAY_SECRET;
  const timestamp = headers.get("x-gateway-timestamp") ?? "";
  if (!secret || !/^\d{13}$/.test(timestamp)) return false;
  if (Math.abs(now.getTime() - Number(timestamp)) > MAX_AGE_MS) return false;

  const provided = Buffer.from(headers.get("x-gateway-signature") ?? "");
  const expected = Buffer.from(signGatewayReport(timestamp, body, secret));
  return provided.length === expected.length && crypto.timingSafeEqual(provided, expected);
}
