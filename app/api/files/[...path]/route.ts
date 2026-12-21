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

  if (req.nextUrl.searchParams.get("link") === "1") {
    return NextResponse.json({ url: await temporaryLink(pathname) }, { headers: { "Cache-Control": "no-store" } });
  }

  const file = await openPrivateFile(pathname, req.headers.get("if-none-match") ?? undefined);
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
    `${contentType === "application/pdf" ? "inline" : "attachment"}; filename="${fileName}"`
  );
  return new NextResponse(file.stream, { headers });
}

function notFound() {
  return new NextResponse("File not found.", { status: 404 });
}
