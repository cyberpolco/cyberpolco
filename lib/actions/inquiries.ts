"use server";

import { revalidatePath } from "next/cache";
import { markInquiryRead, deleteInquiry } from "@/lib/db/inquiries";
import { logActivity } from "@/lib/activity/log";
import { requireRole } from "@/lib/auth/rbac";
import { inquiryTopicLimit } from "@/lib/inquiries-topic";

export async function toggleInquiryReadAction(formData: FormData) {
  const session = await requireRole(["super_admin", "hr_recruiter", "technician", "teacher"]);

  const id = String(formData.get("id") || "");
  const nextState = String(formData.get("nextState") || "true") === "true";
  await markInquiryRead(id, nextState, inquiryTopicLimit(session.role));
  revalidatePath("/admin/inquiries");
}

export async function deleteInquiryAction(formData: FormData) {
  const session = await requireRole(["super_admin"]);

  const id = String(formData.get("id") || "");
  await deleteInquiry(id);
  await logActivity(session, "inquiry.deleted", { targetId: id });
  revalidatePath("/admin/inquiries");
}
