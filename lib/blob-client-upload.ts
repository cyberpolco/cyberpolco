"use client";

import { upload } from "@vercel/blob/client";
import { folderOf } from "@/lib/files/folders";

export type UploadKind =
  | "team-photo"
  | "achievement-photo"
  | "client-logo"
  | "article-thumbnail"
  | "lesson-material"
  | "lesson-audio"
  | "cv"
  | "receipt";

const PATH_PREFIXES: Record<UploadKind, string> = {
  "team-photo": "team-photos",
  "achievement-photo": "achievement-photos",
  "client-logo": "client-logos",
  "article-thumbnail": "article-thumbnails",
  "lesson-material": "lesson-materials",
  "lesson-audio": "lesson-audio",
  cv: "cvs",
  receipt: "receipts",
};

function safeFileName(name: string): string {
  return `${Date.now()}-${name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
}

export async function uploadFileToBlob(
  kind: UploadKind,
  file: File
): Promise<{ url: string; fileName: string }> {
  const pathname = `${PATH_PREFIXES[kind]}/${safeFileName(file.name)}`;

  const blob = await upload(pathname, file, {
    access: folderOf(pathname) ? "private" : "public",
    handleUploadUrl: "/api/blob-upload",
    clientPayload: JSON.stringify({ kind }),
  });

  return { url: blob.url, fileName: file.name };
}
