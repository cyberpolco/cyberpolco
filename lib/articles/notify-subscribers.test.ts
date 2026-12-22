import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/articles", () => ({ getArticleBySlug: vi.fn() }));
vi.mock("@/lib/db/article-subscribers", () => ({
  claimDueArticleNotifications: vi.fn(),
  getConfirmedSubscribers: vi.fn(),
  setArticleNotifiedCount: vi.fn(),
}));
vi.mock("@/lib/email", () => ({ sendEmailBatch: vi.fn() }));
vi.mock("@/lib/email/templates", () => ({ renderTemplate: vi.fn() }));

const { getArticleBySlug } = await import("@/lib/db/articles");
const { claimDueArticleNotifications, getConfirmedSubscribers, setArticleNotifiedCount } = await import(
  "@/lib/db/article-subscribers"
);
const { sendEmailBatch } = await import("@/lib/email");
const { renderTemplate } = await import("@/lib/email/templates");
const { sendDueArticleNotifications } = await import("./notify-subscribers");

const article = {
  slug: "vpns-explained",
  date: "2026-12-01",
  fr: { title: "Les VPN <expliqués>", excerpt: "fr excerpt", body: [] },
  en: { title: "VPNs <explained>", excerpt: "en excerpt", body: [] },
};

function subscriber(email: string, locale: "fr" | "en", token: string) {
  return { id: email, email, locale, token, status: "confirmed" as const, createdAt: "", confirmedAt: "", unsubscribedAt: null };
}

describe("sendDueArticleNotifications", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(renderTemplate).mockImplementation(async (_key, locale, vars) => ({
      subject: `${locale}:${vars.articleTitle}`,
      html: `<a href="${vars.articleUrl}">read</a> <a href="${vars.unsubscribeUrl}">unsub</a>`,
    }));
    vi.mocked(sendEmailBatch).mockImplementation(async (emails) => ({ sent: emails.length, failed: 0 }));
  });

  it("does nothing when no article is due", async () => {
    vi.mocked(claimDueArticleNotifications).mockResolvedValue([]);
    expect(await sendDueArticleNotifications()).toEqual({ articles: 0, sent: 0, failed: 0 });
    expect(sendEmailBatch).not.toHaveBeenCalled();
  });

  it("emails each confirmed subscriber in their language with their own unsubscribe link", async () => {
    vi.mocked(claimDueArticleNotifications).mockResolvedValue([{ slug: article.slug }]);
    vi.mocked(getArticleBySlug).mockResolvedValue(article);
    vi.mocked(getConfirmedSubscribers).mockResolvedValue([
      subscriber("a@example.com", "fr", "tok-a"),
      subscriber("b@example.com", "en", "tok-b"),
    ]);

    const result = await sendDueArticleNotifications();

    expect(result).toEqual({ articles: 1, sent: 2, failed: 0 });
    const emails = vi.mocked(sendEmailBatch).mock.calls[0][0];
    expect(emails[0]).toMatchObject({ to: "a@example.com", subject: "fr:Les VPN &lt;expliqués&gt;" });
    expect(emails[0].html).toContain("https://www.cyberpolco.com/fr/articles/vpns-explained");
    expect(emails[0].html).toContain("https://www.cyberpolco.com/fr/articles/unsubscribe?token=tok-a");
    expect(emails[1].html).toContain("https://www.cyberpolco.com/en/articles/unsubscribe?token=tok-b");
    expect(emails[1].headers?.["List-Unsubscribe"]).toBe(
      "<https://www.cyberpolco.com/api/articles/unsubscribe?token=tok-b>"
    );
    expect(setArticleNotifiedCount).toHaveBeenCalledWith("vpns-explained", 2);
  });
});
