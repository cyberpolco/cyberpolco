"use server";

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  saveClientLogo,
  deleteClientLogo,
  getClientLogoById,
  getClientLogos,
  getNextClientLogoDisplayOrder,
  type ClientLogo,
} from "@/lib/db/client-logos";
import { logActivity } from "@/lib/activity/log";
import { requireRole } from "@/lib/auth/rbac";
import { needsApproval } from "@/lib/auth/approval";
import { addPendingChange } from "@/lib/db/pending-changes";

function revalidateClientLogos() {
  revalidatePath("/admin/cms/clients");
  revalidatePath("/admin/cms");
  revalidatePath("/[locale]", "page");
}

// Only http(s) links are accepted, so a stored website can't become a
// javascript: URL on the public homepage.
function cleanWebsite(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  const withScheme = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(withScheme);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export async function upsertClientLogoAction(formData: FormData) {
  const session = await requireRole(["super_admin", "content_editor"]);

  const originalId = String(formData.get("originalId") || "");
  const id = originalId || crypto.randomUUID();
  const existing = originalId ? await getClientLogoById(originalId) : undefined;

  const logo = String(formData.get("logo") || "") || existing?.logo || "";
  if (!logo) throw new Error("A logo image is required.");

  const kind = formData.get("kind") === "partner" ? "partner" : "client";
  const displayOrder = existing
    ? Number(formData.get("displayOrder") ?? existing.displayOrder) || 0
    : await getNextClientLogoDisplayOrder();

  const record: ClientLogo = {
    id,
    name: String(formData.get("name") || "").trim(),
    logo,
    website: cleanWebsite(String(formData.get("website") || "")),
    kind,
    visible: formData.get("visible") === "on",
    displayOrder,
  };

  // No createdBy/ownership concept, same as team members — see
  // lib/actions/team.ts.
  if (
    existing &&
    needsApproval({ existingRecord: { createdBy: null }, sessionUserId: session.userId, sessionRole: session.role })
  ) {
    await addPendingChange({
      targetTable: "client_logo",
      targetId: existing.id,
      proposedData: record,
      proposedBy: session.userId,
    });
    redirect("/admin/cms/clients?pending=1");
  }

  await saveClientLogo(record);
  revalidateClientLogos();
  redirect("/admin/cms/clients");
}

export async function deleteClientLogoAction(formData: FormData) {
  const session = await requireRole(["super_admin", "content_editor"]);
  const id = String(formData.get("id") || "");
  await deleteClientLogo(id);
  await logActivity(session, "client_logo.deleted", { targetId: id });
  revalidateClientLogos();
}

export async function toggleClientLogoVisibilityAction(formData: FormData) {
  await requireRole(["super_admin", "content_editor"]);
  const existing = await getClientLogoById(String(formData.get("id") || ""));
  if (!existing) return;
  await saveClientLogo({ ...existing, visible: !existing.visible });
  revalidateClientLogos();
}

// Swaps the logo with its neighbour in the current order, then renumbers
// everything 0..n-1 so gaps or duplicate orders left by older edits heal.
export async function moveClientLogoAction(formData: FormData) {
  await requireRole(["super_admin", "content_editor"]);
  const id = String(formData.get("id") || "");
  const direction = formData.get("direction") === "up" ? -1 : 1;

  const rows = await getClientLogos();
  const index = rows.findIndex((r) => r.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= rows.length) return;

  [rows[index], rows[target]] = [rows[target], rows[index]];
  await Promise.all(
    rows.map((row, i) => (row.displayOrder === i ? null : saveClientLogo({ ...row, displayOrder: i })))
  );
  revalidateClientLogos();
}
