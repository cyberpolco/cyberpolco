import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth/rbac";
import { canOpenFile } from "@/lib/files/access";
import { folderOf } from "@/lib/files/folders";
import { openPrivateFile, privateFileUrl, temporaryLink } from "@/lib/files/private-store";

// Kept only by the visitor's own browser, which asks again (and so has its
// access checked again) every time.
const CACHE = "private, no-cache";

/**
 * Opens a private file for someone allowed to see it. With ?link=1, returns
 * a short-lived direct link instead, for Microsoft's slide viewer.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const session = await getSession();
  if (!session) return new NextResponse("Please log in to open this file.", { status: 401 });

  const { path } = await params;
  // ".." would step out of the folder the check below is about.
  if (path.some((part) => part === "." || part === ".." || part.includes("/"))) return notFound();
  const pathname = path.join("/");
  const folder = folderOf(pathname);
  // Not allowed looks the same as not there.
  if (!folder || !(await canOpenFile(session, folder, privateFileUrl(pathname)))) return notFound();

  const isAudio = folder === "lesson-audio";
  if (req.nextUrl.searchParams.get("link") === "1") {
    // Audios only play on the lesson page: no link that works without logging in.
    if (isAudio) return notFound();
    return NextResponse.json({ url: await temporaryLink(pathname) }, { headers: { "Cache-Control": "no-store" } });
  }

  // Audio players ask for one part at a time: iPhones won't play without it,
  // and it's how anyone skips ahead.
  const asked = isAudio ? req.headers.get("range") : null;
  const range = asked && /^bytes=(\d+-\d*|-\d+)$/.test(asked) ? asked : undefined;
  let file;
  try {
    file = await openPrivateFile(pathname, range ? undefined : (req.headers.get("if-none-match") ?? undefined), range);
  } catch (error) {
    // The Blob library only reports the status in its message.
    if (range && error instanceof Error && error.message.includes(": 416")) return new NextResponse(null, { status: 416 });
    throw error;
  }
  if (!file) return notFound();
  const headers = new Headers({ "Cache-Control": CACHE, ETag: file.blob.etag });
  if (file.statusCode === 304) return new NextResponse(null, { status: 304, headers });

  const { contentType, size } = file.blob;
  // Stored names start with the upload time.
  const fileName = pathname.slice(folder.length + 1).replace(/^\d{13}-/, "").replace(/[^\w.-]/g, "_");
  headers.set("Content-Type", contentType);
  headers.set("Content-Length", String(size));
  headers.set(
    "Content-Disposition",
    `${isAudio || contentType === "application/pdf" ? "inline" : "attachment"}; filename="${fileName}"`
  );
  if (isAudio) headers.set("Accept-Ranges", "bytes");
  const contentRange = file.headers.get("content-range");
  if (contentRange) headers.set("Content-Range", contentRange);
  return new NextResponse(file.stream, { status: contentRange ? 206 : 200, headers });
}

function notFound() {
  return new NextResponse("File not found.", { status: 404 });
}
