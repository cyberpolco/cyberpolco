import crypto from "crypto";

/**
 * Encrypts short secrets that have to be shown again later (login passwords
 * are hashed instead). AES-256-GCM, so altered text is refused, not garbled.
 * The key lives only in Vercel: a copy of the database can't be read alone.
 */
const PREFIX = "enc:v1:";
const IV_BYTES = 12;
const TAG_BYTES = 16;

function getKey(): Buffer {
  const hex = process.env.WIFI_PASSWORD_KEY?.trim() ?? "";
  if (!/^[0-9a-f]{64}$/i.test(hex)) throw new Error("WIFI_PASSWORD_KEY must be 64 hexadecimal characters.");
  return Buffer.from(hex, "hex");
}

export function isEncrypted(text: string): boolean {
  return text.startsWith(PREFIX);
}

/** Leaves empty and already encrypted text as it is. */
export function encryptText(text: string): string {
  if (!text || isEncrypted(text)) return text;
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv("aes-256-gcm", getKey(), iv, { authTagLength: TAG_BYTES });
  const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}

/**
 * Returns text that was never encrypted as it is. Throws on a wrong key:
 * showing a blank instead could get the blank saved over the password.
 */
export function decryptText(text: string): string {
  if (!isEncrypted(text)) return text;
  const data = Buffer.from(text.slice(PREFIX.length), "base64");
  const decipher = crypto.createDecipheriv("aes-256-gcm", getKey(), data.subarray(0, IV_BYTES), {
    authTagLength: TAG_BYTES,
  });
  decipher.setAuthTag(data.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
  return decipher.update(data.subarray(IV_BYTES + TAG_BYTES), undefined, "utf8") + decipher.final("utf8");
}
