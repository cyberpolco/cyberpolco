import bcrypt from "bcryptjs";

/** bcrypt work factor for every password we store. Each +1 doubles the work. */
export const PASSWORD_HASH_COST = 12;

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, PASSWORD_HASH_COST);
}

/**
 * Checks a login password so that every failure costs the same bcrypt work,
 * whether the account doesn't exist (pass undefined), has a hash from before
 * the cost was raised, or has a current one. Otherwise response time would
 * tell an attacker which accounts are real.
 */
export async function verifyLoginPassword(password: string, storedHash: string | undefined): Promise<boolean> {
  if (!storedHash) {
    await bcrypt.hash(password, PASSWORD_HASH_COST);
    return false;
  }

  if (await bcrypt.compare(password, storedHash)) return true;

  // Top up an older, cheaper hash: 2^c + (2^c + 2^(c+1) + … + 2^(COST-1)) = 2^COST.
  for (let cost = bcrypt.getRounds(storedHash); cost < PASSWORD_HASH_COST; cost++) {
    await bcrypt.hash(password, cost);
  }
  return false;
}
