import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hasPlainPasswords, withEncryptedPasswords, withReadablePasswords } from "./site-passwords";

const client = { id: "c1", sites: [{ id: "s1", wifiPassword: "Pässwörd 1", accountPassword: "" }] };

describe("site passwords", () => {
  beforeEach(() => {
    vi.stubEnv("WIFI_PASSWORD_KEY", "ab".repeat(32));
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("encrypts and reads back, leaving empty passwords and other fields alone", () => {
    const stored = withEncryptedPasswords(client);
    expect(JSON.stringify(stored)).not.toContain("Pässwörd");
    expect(stored.sites[0]).toMatchObject({ id: "s1", accountPassword: "" });
    expect(withReadablePasswords(stored)).toEqual(client);
  });

  it("doesn't encrypt twice when a stored record is saved again", () => {
    const stored = withEncryptedPasswords(client);
    expect(withEncryptedPasswords(stored)).toEqual(stored);
  });

  it("still reads passwords saved before encryption", () => {
    expect(withReadablePasswords(client)).toEqual(client);
    expect(hasPlainPasswords(client)).toBe(true);
    expect(hasPlainPasswords(withEncryptedPasswords(client))).toBe(false);
  });

  it("refuses to save in plain text, or show a blank, when the key is missing or wrong", () => {
    const stored = withEncryptedPasswords(client);
    vi.stubEnv("WIFI_PASSWORD_KEY", "cd".repeat(32));
    expect(() => withReadablePasswords(stored)).toThrow();
    vi.stubEnv("WIFI_PASSWORD_KEY", "");
    expect(() => withReadablePasswords(stored)).toThrow(/WIFI_PASSWORD_KEY/);
    expect(() => withEncryptedPasswords(client)).toThrow(/WIFI_PASSWORD_KEY/);
  });
});
