const PRIVATE_HOST_SUFFIX = ".private.blob.vercel-storage.com";

/**
 * The address to open a stored file at. Private files go through
 * /api/files, which checks who is asking; public ones are opened directly.
 * Safe to use in the browser.
 */
export function fileHref(url: string): string {
  if (!URL.canParse(url)) return url;
  const { hostname, pathname } = new URL(url);
  return hostname.endsWith(PRIVATE_HOST_SUFFIX) ? `/api/files${pathname}` : url;
}
