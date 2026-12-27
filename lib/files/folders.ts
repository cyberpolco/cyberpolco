/** Folders whose files are private. No server code here: the browser uses it too. */
export const PRIVATE_FOLDERS = ["cvs", "receipts", "invoices", "certificates", "lesson-materials", "lesson-audio"] as const;
export type PrivateFolder = (typeof PRIVATE_FOLDERS)[number];

export function folderOf(pathname: string): PrivateFolder | undefined {
  return PRIVATE_FOLDERS.find((folder) => pathname.startsWith(`${folder}/`));
}
