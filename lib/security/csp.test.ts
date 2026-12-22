import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createRequire } from "node:module";
import nextConfig from "@/next.config";
import proxy from "@/proxy";
import { PUBLIC_CSP, portalCsp } from "./csp";

// The public-site router; not what is tested here.
vi.mock("next-intl/middleware", () => ({ default: () => () => new Response() }));

// How Next.js matches a header rule's source (it ships no types for this).
const { pathToRegexp } = createRequire(import.meta.url)("next/dist/compiled/path-to-regexp") as {
  pathToRegexp: (source: string) => RegExp;
};

const scriptSrc = (csp: string | null) => csp?.split("; ").find((d) => d.startsWith("script-src ")) ?? "";

async function configCsp(path: string): Promise<string[]> {
  const rules = (await nextConfig.headers!()) ?? [];
  return rules
    .filter((rule) => pathToRegexp(rule.source).test(path))
    .flatMap((rule) => rule.headers.filter((h) => h.key === "Content-Security-Policy").map((h) => h.value));
}

describe("portal Content-Security-Policy", () => {
  it("allows only scripts carrying this visit's nonce", () => {
    const src = scriptSrc(portalCsp("abc"));
    expect(src).toContain("'nonce-abc'");
    expect(src).toContain("'strict-dynamic'");
    expect(src).not.toContain("unsafe-inline");
    expect(src).not.toContain("unsafe-eval");
  });

  it("sends a fresh nonce on every portal page, to Next.js and to the browser", async () => {
    const nonces = new Set<string>();
    for (const path of ["/admin/login", "/admin/forgot-password", "/admin/login"]) {
      const res = proxy(new NextRequest(`https://www.cyberpolco.com${path}`));
      const csp = res.headers.get("content-security-policy");
      expect(res.headers.get("x-middleware-request-content-security-policy")).toBe(csp);
      nonces.add(/'nonce-([^']+)'/.exec(csp ?? "")?.[1] ?? "");
    }
    expect(nonces.size).toBe(3);
    expect(nonces.has("")).toBe(false);
  });

  it("gives the portal no second, looser policy from next.config", async () => {
    for (const path of ["/admin", "/admin/login", "/admin/academy/my-courses/x"]) {
      expect(await configCsp(path)).toEqual([]);
    }
  });

  it("keeps the public website's policy everywhere else", async () => {
    for (const path of ["/", "/en", "/fr/services/x", "/api/files/cvs/a.pdf", "/administrator"]) {
      expect(await configCsp(path), path).toEqual([PUBLIC_CSP]);
    }
  });
});
