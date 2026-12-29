import { contactEmails } from "@/lib/content/company";
import type { Problem } from "@/lib/db/problems";
import { sendEmail } from "@/lib/email";
import { escapeHtml } from "@/lib/email/escape-html";
import { BASE_URL } from "@/lib/seo";
import { SITE_TIME_ZONE } from "@/lib/utils/date-format";

const MAX_LISTED = 50;

/** "22 Dec 2026, 18:05", Kinshasa time. */
export function formatProblemTime(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: SITE_TIME_ZONE,
  });
}

export async function sendProblemEmail(
  subject: string,
  problems: Pick<Problem, "title" | "details" | "link" | "count" | "lastAt">[]
): Promise<void> {
  const items = problems.slice(0, MAX_LISTED).map(
    (p) =>
      `<p><strong>${escapeHtml(p.title)}</strong><br>${escapeHtml(p.details)}<br>` +
      `${formatProblemTime(p.lastAt)} (Kinshasa)${p.count > 1 ? `, happened ${p.count} times` : ""}. ` +
      `<a href="${BASE_URL}${p.link}">Open the page</a></p>`
  );
  const more = problems.length - items.length;
  if (more > 0) items.push(`<p>And ${more} more on the dashboard.</p>`);
  items.push(
    `<p>When it's dealt with, mark it as resolved on the <a href="${BASE_URL}/admin/dashboard">dashboard</a>. Technical details are in the Vercel logs.</p>`
  );
  await sendEmail({ to: contactEmails.info, subject: `[Alert] ${subject}`, html: items.join("\n") });
}
