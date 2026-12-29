"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { saveJob, deleteJob, type Job, type JobStatus } from "@/lib/db/jobs";
import { logActivity } from "@/lib/activity/log";
import { requireRole } from "@/lib/auth/rbac";
import { JOB_SECTIONS, type JobSections } from "@/lib/jobs/sections";
import { fromDatetimeLocalValue } from "@/lib/utils/date-format";

function readSections(formData: FormData, locale: "fr" | "en"): JobSections {
  const sections: JobSections = {};
  for (const key of JOB_SECTIONS) {
    const text = String(formData.get(`${key}_${locale}`) || "").trim();
    if (text) sections[key] = text;
  }
  return sections;
}

function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export async function upsertJobAction(formData: FormData) {
  await requireRole(["super_admin", "hr_recruiter"]);

  const id = String(formData.get("id") || crypto.randomUUID());
  const title_en = String(formData.get("title_en") || "");
  const title_fr = String(formData.get("title_fr") || "");
  const existingSlug = String(formData.get("existingSlug") || "");

  const job: Job = {
    id,
    slug: existingSlug || slugify(title_en || title_fr),
    status: (formData.get("status") as JobStatus) || "open",
    openAt: fromDatetimeLocalValue(String(formData.get("openAt") || "")),
    closeAt: fromDatetimeLocalValue(String(formData.get("closeAt") || "")),
    createdAt: String(formData.get("createdAt") || new Date().toISOString()),
    fr: {
      title: title_fr,
      location: String(formData.get("location_fr") || ""),
      type: String(formData.get("type_fr") || ""),
      description: String(formData.get("description_fr") || ""),
      sections: readSections(formData, "fr"),
    },
    en: {
      title: title_en,
      location: String(formData.get("location_en") || ""),
      type: String(formData.get("type_en") || ""),
      description: String(formData.get("description_en") || ""),
      sections: readSections(formData, "en"),
    },
  };

  await saveJob(job);
  revalidatePath("/admin/jobs");
  revalidatePath("/[locale]/careers", "page");
  revalidatePath("/sitemap.xml");
  redirect("/admin/jobs");
}

export async function deleteJobAction(formData: FormData) {
  const session = await requireRole(["super_admin", "hr_recruiter"]);

  const id = String(formData.get("id") || "");
  await deleteJob(id);
  await logActivity(session, "job.deleted", { targetId: id });
  revalidatePath("/admin/jobs");
  revalidatePath("/[locale]/careers", "page");
  revalidatePath("/sitemap.xml");
}
