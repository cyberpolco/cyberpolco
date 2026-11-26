import crypto from "crypto";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "./client";
import { passwordResetTokens as passwordResetTokensTable } from "./schema";

export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;

export function hashResetToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

// Returns the raw token — the only time it exists outside the email link.
export async function createPasswordResetToken(userId: string): Promise<string> {
  const token = crypto.randomBytes(32).toString("base64url");
  const now = Date.now();
  await db.insert(passwordResetTokensTable).values({
    tokenHash: hashResetToken(token),
    userId,
    expiresAt: new Date(now + PASSWORD_RESET_TTL_MS).toISOString(),
    usedAt: null,
    createdAt: new Date(now).toISOString(),
  });
  return token;
}

// Looks up an unused, unexpired token without consuming it — for rendering
// the reset form.
export async function findValidResetToken(token: string): Promise<{ userId: string } | undefined> {
  const [row] = await db
    .select()
    .from(passwordResetTokensTable)
    .where(and(eq(passwordResetTokensTable.tokenHash, hashResetToken(token)), isNull(passwordResetTokensTable.usedAt)));
  if (!row || new Date(row.expiresAt).getTime() < Date.now()) return undefined;
  return { userId: row.userId };
}

// Marks the token used in one conditional UPDATE, so a link double-submitted
// can only ever reset the password once.
export async function consumeResetToken(token: string): Promise<{ userId: string } | undefined> {
  const [row] = await db
    .update(passwordResetTokensTable)
    .set({ usedAt: new Date().toISOString() })
    .where(and(eq(passwordResetTokensTable.tokenHash, hashResetToken(token)), isNull(passwordResetTokensTable.usedAt)))
    .returning();
  if (!row || new Date(row.expiresAt).getTime() < Date.now()) return undefined;
  return { userId: row.userId };
}
