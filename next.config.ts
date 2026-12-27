import { execSync } from "node:child_process";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import pkg from "./package.json";
import { PUBLIC_CSP } from "./lib/security/csp";
import { BASE_COMMIT, versionFrom } from "./lib/version-from-commits.mjs";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

// The version comes from the labels on the commits since BASE_COMMIT (see
// lib/version-from-commits.mjs), so nobody edits it by hand; package.json's
// version is only the fallback when git can't be read. The "+N" suffix is the
// total commit count, which proves which build is live. Requires "Deep Clone"
// enabled in Vercel's Project Settings → Git; otherwise Vercel's default
// shallow clone doesn't have the commits to read.
function computeAppVersion(): string {
  try {
    const git = (args: string) => execSync(`git ${args}`, { maxBuffer: 64 * 1024 * 1024 }).toString().trim();
    const subjects = git(`log --reverse --no-merges --format=%s ${BASE_COMMIT}..HEAD`).split("\n");
    return `${versionFrom(subjects)}+${git("rev-list --count HEAD")}`;
  } catch {
    return pkg.version;
  }
}

process.env.NEXT_PUBLIC_APP_VERSION = computeAppVersion();

// The Content-Security-Policy is in lib/security/csp.ts.
const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "X-Frame-Options", value: "DENY" },
];

// Old service pages → the block that now covers them.
const MOVED_SERVICES = {
  consulting: "cybersecurity",
  "soc-mssp": "cybersecurity",
  "background-checks": "cybersecurity",
  "starlink-deployment": "connectivity-solutions",
};

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com" },
    ],
  },
  experimental: {
    // Files go from the browser straight to Blob storage (BlobFileField), so
    // actions only receive text and file links. Next's default is 1MB; this
    // leaves room for very long articles without accepting huge requests.
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },
  async redirects() {
    return Object.entries(MOVED_SERVICES).map(([from, to]) => ({
      source: `/:locale(fr|en)/services/${from}`,
      destination: `/:locale/services/${to}`,
      permanent: true,
    }));
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      // Everywhere but the portal, which gets its own from proxy.ts.
      {
        source: "/:path((?!admin$|admin/).*)",
        headers: [{ key: "Content-Security-Policy", value: PUBLIC_CSP }],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
