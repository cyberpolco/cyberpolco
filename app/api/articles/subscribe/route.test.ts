import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/db/article-subscribers", () => ({ upsertPendingSubscriber: vi.fn() }));
vi.mock("@/lib/email/templates", () => ({ sendTemplatedEmail: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn(),
  getClientIp: vi.fn(() => "1.2.3.4"),
}));
vi.mock("@/lib/turnstile", () => ({ verifyTurnstileToken: vi.fn() }));

const { upsertPendingSubscriber } = await import("@/lib/db/article-subscribers");
const { sendTemplatedEmail } = await import("@/lib/email/templates");
const { checkRateLimit } = await import("@/lib/rate-limit");
const { verifyTurnstileToken } = await import("@/lib/turnstile");
const { POST } = await import("./route");

function makeRequest(body: unknown) {
  return new NextRequest("http://localhost/api/articles/subscribe", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

const pending = {
  id: "s1",
  email: "ada@example.com",
  locale: "en" as const,
  status: "pending" as const,
  token: "tok",
  createdAt: "2026-12-19T00:00:00.000Z",
  confirmedAt: null,
  unsubscribedAt: null,
};

describe("POST /api/articles/subscribe", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(checkRateLimit).mockResolvedValue({ success: true, remaining: 4 });
    vi.mocked(verifyTurnstileToken).mockResolvedValue(true);
  });

  it("sends a confirmation link in the visitor's language", async () => {
    vi.mocked(upsertPendingSubscriber).mockResolvedValue(pending);
    const res = await POST(makeRequest({ email: "Ada@Example.com", locale: "en", turnstileToken: "t" }));
    expect(res.status).toBe(200);
    expect(sendTemplatedEmail).toHaveBeenCalledWith({
      key: "article_subscribe_confirm",
      to: "ada@example.com",
      locale: "en",
      vars: { confirmUrl: "https://www.cyberpolco.com/en/articles/subscribe/confirm?token=tok" },
    });
  });

  it("answers the same way for an address that is already confirmed, without emailing", async () => {
    vi.mocked(upsertPendingSubscriber).mockResolvedValue(null);
    const res = await POST(makeRequest({ email: "ada@example.com", locale: "fr" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(sendTemplatedEmail).not.toHaveBeenCalled();
  });

  it("silently drops honeypot submissions", async () => {
    const res = await POST(makeRequest({ email: "bot@example.com", website: "http://spam" }));
    expect(res.status).toBe(200);
    expect(upsertPendingSubscriber).not.toHaveBeenCalled();
  });

  it("rejects an invalid email", async () => {
    const res = await POST(makeRequest({ email: "not-an-email" }));
    expect(res.status).toBe(400);
  });

  it("rejects a failed captcha", async () => {
    vi.mocked(verifyTurnstileToken).mockResolvedValue(false);
    const res = await POST(makeRequest({ email: "ada@example.com" }));
    expect(res.status).toBe(400);
    expect(upsertPendingSubscriber).not.toHaveBeenCalled();
  });
});
