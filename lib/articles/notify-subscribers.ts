import { getArticleBySlug } from "@/lib/db/articles";
import {
  claimDueArticleNotifications,
  getConfirmedSubscribers,
  setArticleNotifiedCount,
} from "@/lib/db/article-subscribers";
import { sendEmailBatch } from "@/lib/email";
import { renderTemplate } from "@/lib/email/templates";
import { escapeHtml } from "@/lib/email/escape-html";
import { BASE_URL } from "@/lib/seo";
import { reportProblem } from "@/lib/problems/report";

export function unsubscribeUrl(locale: "fr" | "en", token: string): string {
  return `${BASE_URL}/${locale}/articles/unsubscribe?token=${token}`;
}

/**
 * Emails every article that's been asked to go out and whose publish date
 * has arrived. Safe to call from anywhere, any number of times: each article
 * is claimed atomically before sending (see claimDueArticleNotifications).
 */
export async function sendDueArticleNotifications(): Promise<{ articles: number; sent: number; failed: number }> {
  const claimed = await claimDueArticleNotifications();
  if (claimed.length === 0) return { articles: 0, sent: 0, failed: 0 };

  const subscribers = await getConfirmedSubscribers();
  let sent = 0;
  let failed = 0;

  for (const { slug } of claimed) {
    const article = await getArticleBySlug(slug);
    if (!article) continue;

    // Rendered once per language, then personalised with each subscriber's
    // own unsubscribe link.
    const rendered = {} as Record<"fr" | "en", { subject: string; html: string }>;
    for (const locale of ["fr", "en"] as const) {
      rendered[locale] = await renderTemplate("article_new", locale, {
        articleTitle: escapeHtml(article[locale].title),
        articleExcerpt: escapeHtml(article[locale].excerpt),
        articleUrl: `${BASE_URL}/${locale}/articles/${article.slug}`,
        unsubscribeUrl: "__UNSUBSCRIBE_URL__",
      });
    }

    const result = await sendEmailBatch(
      subscribers.map((s) => {
        const url = unsubscribeUrl(s.locale, s.token);
        const { subject, html } = rendered[s.locale];
        return {
          to: s.email,
          subject,
          html: html.replaceAll("__UNSUBSCRIBE_URL__", url),
          headers: {
            "List-Unsubscribe": `<${BASE_URL}/api/articles/unsubscribe?token=${s.token}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        };
      })
    );
    await setArticleNotifiedCount(slug, result.sent);
    sent += result.sent;
    failed += result.failed;
    if (result.failed > 0) {
      await reportProblem({
        key: `article.email:${slug}`,
        severity: "daily",
        title: "Some subscribers didn't get an article email",
        details: `Article "${slug}": ${result.failed} of ${subscribers.length} emails failed. They aren't sent again automatically.`,
        link: "/admin/articles",
      });
    }
  }

  return { articles: claimed.length, sent, failed };
}
