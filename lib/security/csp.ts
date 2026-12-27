/**
 * The Content-Security-Policy, in one place for both its users:
 * next.config.ts sends it for the public website, proxy.ts for the portal
 * (/admin) with a one-time nonce. No imports: next.config.ts loads this.
 */
const SHARED = [
  "default-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://*.public.blob.vercel-storage.com",
  "connect-src 'self' https://cdn.jsdelivr.net https://vercel.com https://*.public.blob.vercel-storage.com https://challenges.cloudflare.com",
  // Blob storage is in frame-src so files can show inline. Office Online is
  // how PPTX slides get a paged preview (see LessonMaterialViewer). blob: is
  // the invoice PDF preview, built in the browser from the server's bytes.
  // youtube-nocookie.com plays lesson videos.
  "frame-src blob: https://challenges.cloudflare.com https://*.public.blob.vercel-storage.com https://view.officeapps.live.com https://www.youtube-nocookie.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
];

/**
 * Public pages are built ahead and shared between visitors, so they can't
 * carry a per-visit nonce: inline scripts stay allowed there. They hold no
 * logins or private data.
 */
export const PUBLIC_CSP = ["script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com", ...SHARED].join("; ");

/**
 * The portal: only scripts carrying this visit's nonce run, plus scripts
 * they load themselves ('strict-dynamic', e.g. the CAPTCHA). An injected
 * script has no nonce, so it doesn't run. 'self' and the CAPTCHA host are
 * fallbacks for browsers too old to know 'strict-dynamic'.
 */
export function portalCsp(nonce: string, dev = false): string {
  return [
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://challenges.cloudflare.com${dev ? " 'unsafe-eval'" : ""}`,
    // The PDF viewer's worker, which script-src would otherwise decide.
    "worker-src 'self' blob:",
    ...SHARED,
  ].join("; ");
}

export function newNonce(): string {
  return btoa(crypto.randomUUID());
}
