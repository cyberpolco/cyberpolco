import { del, get, issueSignedToken, presignUrl, put } from "@vercel/blob";
import { folderOf } from "./folders";

/**
 * Two Blob stores: the public one (BLOB_READ_WRITE_TOKEN) holds the
 * website's images; this private one holds CVs, receipts, invoices,
 * certificates and lesson materials. Nothing in it opens without our token,
 * so visitors only get files through /api/files.
 */
const TEMPORARY_LINK_MS = 10 * 60_000;

export function privateToken(): string {
  const token = process.env.PRIVATE_BLOB_READ_WRITE_TOKEN;
  if (!token) throw new Error("PRIVATE_BLOB_READ_WRITE_TOKEN is not set.");
  return token;
}

/** Tokens look like vercel_blob_rw_<store id>_<secret>. */
function storeOrigin(token: string, access: "public" | "private"): string {
  return `https://${token.split("_")[3].toLowerCase()}.${access}.blob.vercel-storage.com`;
}

export function privateFileUrl(pathname: string): string {
  return `${storeOrigin(privateToken(), "private")}/${pathname}`;
}

function pathnameIn(url: string, origin: string): string | undefined {
  if (!URL.canParse(url)) return undefined;
  const parsed = new URL(url);
  return parsed.origin === origin ? parsed.pathname.slice(1) : undefined;
}

/** The file's path if it's in our own private store, else undefined. */
export function privatePathname(url: string): string | undefined {
  return pathnameIn(url, storeOrigin(privateToken(), "private"));
}

/** The path of a private kind of file still in our public store. */
export function publicOriginalPathname(url: string): string | undefined {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  const pathname = token ? pathnameIn(url, storeOrigin(token, "public")) : undefined;
  return pathname && folderOf(pathname) ? pathname : undefined;
}

export async function putPrivateFile(
  pathname: string,
  body: Buffer,
  options: { contentType: string; allowOverwrite?: boolean }
): Promise<string> {
  const blob = await put(pathname, body, {
    access: "private",
    addRandomSuffix: false,
    token: privateToken(),
    ...options,
  });
  return blob.url;
}

export function openPrivateFile(pathname: string, ifNoneMatch?: string) {
  return get(pathname, { access: "private", token: privateToken(), ifNoneMatch });
}

/** A file's bytes, from whichever store it is in. */
export async function readStoredFile(url: string): Promise<Uint8Array | undefined> {
  const pathname = privatePathname(url);
  if (pathname) {
    const file = await openPrivateFile(pathname);
    return file?.stream ? new Uint8Array(await new Response(file.stream).arrayBuffer()) : undefined;
  }
  const res = await fetch(url);
  return res.ok ? new Uint8Array(await res.arrayBuffer()) : undefined;
}

/** For Microsoft's slide viewer, which can't log in: opens this one file for 10 minutes. */
export async function temporaryLink(pathname: string): Promise<string> {
  const validUntil = Date.now() + TEMPORARY_LINK_MS;
  const signed = await issueSignedToken({ pathname, operations: ["get"], validUntil, token: privateToken() });
  const { presignedUrl } = await presignUrl(signed, { operation: "get", access: "private", pathname, validUntil });
  return presignedUrl;
}

/**
 * Deletes a private kind of file, and the public original it was copied from
 * if that is still there. Leaves addresses outside our stores alone.
 */
export async function deleteStoredFile(url: string): Promise<void> {
  const pathname = privatePathname(url) ?? publicOriginalPathname(url);
  if (!pathname || !folderOf(pathname)) return;
  await del(pathname, { token: privateToken() });
  const publicToken = process.env.BLOB_READ_WRITE_TOKEN;
  if (publicToken) await del(pathname, { token: publicToken });
}
