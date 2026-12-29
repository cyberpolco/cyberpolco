"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { saveArticle, deleteArticle, getArticleBySlug } from "@/lib/db/articles";
import { logActivity } from "@/lib/activity/log";
import { requireRole } from "@/lib/auth/rbac";
import { needsApproval } from "@/lib/auth/approval";
import { addPendingChange } from "@/lib/db/pending-changes";
import type { Article } from "@/lib/content/articles";
import { isTextAlign, type TextAlign } from "@/lib/types/text-align";
import {
  cancelArticleNotification,
  carryOverArticleNotification,
  requestArticleNotification,
} from "@/lib/db/article-subscribers";
import { sendDueArticleNotifications } from "@/lib/articles/notify-subscribers";
import { renderTemplate } from "@/lib/email/templates";
import { escapeHtml } from "@/lib/email/escape-html";
import { sendEmail } from "@/lib/email";
import { checkRateLimit } from "@/lib/rate-limit";
import { BASE_URL } from "@/lib/seo";
import { reportProblem } from "@/lib/problems/report";
import { siteDay } from "@/lib/utils/date-format";

function textAlign(formData: FormData, name: string): TextAlign {
  const value = formData.get(name);
  return isTextAlign(value) ? value : "left";
}

function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export async function upsertArticleAction(formData: FormData) {
  const session = await requireRole(["super_admin", "content_editor"]);

  const originalSlug = String(formData.get("originalSlug") || "");
  const submittedSlug = String(formData.get("slug") || "").trim();
  const title_fr = String(formData.get("title_fr") || "");
  const title_en = String(formData.get("title_en") || "");

  // The slug field is user-editable now (see ArticleForm.tsx), so it's the
  // primary source; falling back to a title-derived slug only covers the
  // defensive case of it somehow arriving blank.
  const slug = slugify(submittedSlug) || slugify(title_en || title_fr);

  const image = String(formData.get("image") || "").trim();

  const article: Article = {
    slug,
    date: String(formData.get("date") || siteDay()),
    image: image || undefined,
    fr: {
      title: title_fr,
      excerpt: String(formData.get("excerpt_fr") || ""),
      excerptAlign: textAlign(formData, "excerptAlign_fr"),
      body: String(formData.get("body_fr") || "")
        .split(/\n\s*\n/)
        // Keep leading indentation: it's meaningful in Markdown (nested lists).
        .map((p) => p.replace(/^\n+/, "").trimEnd())
        .filter(Boolean),
      bodyAlign: textAlign(formData, "bodyAlign_fr"),
    },
    en: {
      title: title_en,
      excerpt: String(formData.get("excerpt_en") || ""),
      excerptAlign: textAlign(formData, "excerptAlign_en"),
      body: String(formData.get("body_en") || "")
        .split(/\n\s*\n/)
        // Keep leading indentation: it's meaningful in Markdown (nested lists).
        .map((p) => p.replace(/^\n+/, "").trimEnd())
        .filter(Boolean),
      bodyAlign: textAlign(formData, "bodyAlign_en"),
    },
  };

  // Articles have no createdBy/ownership concept, so — like the other
  // no-owner content types — any edit of an existing article by a
  // non-super_admin always needs review; only creating a brand new one
  // is free (see lib/auth/approval.ts).
  const existing = originalSlug ? await getArticleBySlug(originalSlug) : undefined;
  if (
    existing &&
    needsApproval({ existingRecord: { createdBy: null }, sessionUserId: session.userId, sessionRole: session.role })
  ) {
    await addPendingChange({
      targetTable: "article",
      targetId: originalSlug,
      proposedData: article,
      proposedBy: session.userId,
    });
    redirect("/admin/articles?pending=1");
  }

  await saveArticle(article);
  // Articles are keyed by slug (onConflictDoUpdate targets it), so editing
  // the slug on an existing article inserts a new row rather than renaming
  // the old one in place — without this, the old slug's row would be left
  // behind as an orphan.
  if (originalSlug && originalSlug !== slug) {
    await carryOverArticleNotification(originalSlug, slug);
    await deleteArticle(originalSlug);
  }

  // "Send to subscribers": only ever goes out once per article. Ticked on a
  // scheduled article, it waits for the publish date (daily cron).
  if (formData.get("notifySubscribers") === "on") {
    await requestArticleNotification(slug);
    after(async () => {
      try {
        await sendDueArticleNotifications();
      } catch (err) {
        console.error("Failed to send article notifications:", err);
        await reportProblem({
          key: `article.send:${slug}`,
          severity: "daily",
          title: "An article wasn't emailed to subscribers",
          details: `Article "${slug}": sending stopped before finishing.`,
          link: "/admin/articles",
        });
      }
    });
  } else {
    await cancelArticleNotification(slug);
  }
  revalidatePath("/admin/articles");
  revalidatePath("/[locale]/articles", "page");
  revalidatePath("/[locale]/articles/[slug]", "page");
  revalidatePath("/[locale]", "page");
  revalidatePath("/sitemap.xml");
  redirect("/admin/articles");
}

export async function deleteArticleAction(formData: FormData) {
  const session = await requireRole(["super_admin", "content_editor"]);

  const slug = String(formData.get("slug") || "");
  await deleteArticle(slug);
  await logActivity(session, "article.deleted", { target: slug });
  revalidatePath("/admin/articles");
  revalidatePath("/[locale]/articles", "page");
  revalidatePath("/[locale]/articles/[slug]", "page");
  revalidatePath("/[locale]", "page");
  revalidatePath("/sitemap.xml");
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// "Send me a test" on the article form: the subscriber email exactly as it
// would go out, built from what's in the form now (saved or not), sent only
// to the address typed in. Same shape as sendTemplateTestAction.
export async function sendArticleTestAction(
  formData: FormData
): Promise<{ ok: true; to: string } | { ok: false; message: string }> {
  const session = await requireRole(["super_admin", "content_editor"]);
  if (!(await checkRateLimit(`article-test:${session.userId}`, 10, 10 * 60_000)).success) {
    return { ok: false, message: "Too many test emails — wait a few minutes and try again." };
  }

  const to = String(formData.get("testTo") || "").trim();
  if (!EMAIL_PATTERN.test(to)) return { ok: false, message: "Enter a valid email address to send the test to." };
  const locale = formData.get("testLocale") === "fr" ? "fr" : "en";
  const title = String(formData.get(`title_${locale}`) || "").trim();
  const excerpt = String(formData.get(`excerpt_${locale}`) || "").trim();
  if (!title || !excerpt) {
    return { ok: false, message: `Fill in the ${locale === "fr" ? "French" : "English"} title and excerpt first.` };
  }
  const slug = slugify(String(formData.get("slug") || "")) || slugify(title);

  const { subject, html } = await renderTemplate("article_new", locale, {
    articleTitle: escapeHtml(title),
    articleExcerpt: escapeHtml(excerpt),
    articleUrl: `${BASE_URL}/${locale}/articles/${slug}`,
    // A test recipient isn't on the list, so there's nothing to unsubscribe.
    unsubscribeUrl: `${BASE_URL}/${locale}/articles`,
  });
  try {
    await sendEmail({ to, subject: `[TEST] ${subject}`, html });
  } catch (err) {
    console.error("Article test email failed:", err);
    return { ok: false, message: "The email provider refused the message. Check the address and try again." };
  }
  return { ok: true, to };
}
