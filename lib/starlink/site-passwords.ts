import { decryptText, encryptText, isEncrypted } from "@/lib/crypto/secret-text";

/**
 * A kit's Wi-Fi and Starlink account passwords are encrypted in the database
 * and stay so in every record the code passes around. Only pages that show
 * them call withReadablePasswords.
 */
type Passwords = { wifiPassword: string; accountPassword: string };
type WithSites = { sites: Passwords[] };

function mapPasswords<T extends WithSites>(record: T, change: (text: string) => string): T {
  return {
    ...record,
    sites: record.sites.map((site) => ({
      ...site,
      wifiPassword: change(site.wifiPassword ?? ""),
      accountPassword: change(site.accountPassword ?? ""),
    })),
  };
}

export function withEncryptedPasswords<T extends WithSites>(record: T): T {
  return mapPasswords(record, encryptText);
}

export function withReadablePasswords<T extends WithSites>(record: T): T {
  return mapPasswords(record, decryptText);
}

export function hasPlainPasswords(record: WithSites): boolean {
  return record.sites.some((site) =>
    [site.wifiPassword, site.accountPassword].some((text) => Boolean(text) && !isEncrypted(text))
  );
}
