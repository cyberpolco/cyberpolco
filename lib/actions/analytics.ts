"use server";

import { headers } from "next/headers";
import { incrementArticleView, incrementArticleShare } from "@/lib/db/articles";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

// Public, unauthenticated actions — any site visitor viewing or sharing an
// article triggers these, not just logged-in admins. The browser already
// counts each article once per session (ArticleViewTracker), so these limits
// only stop scripts calling the actions directly. They leave room for several
// readers behind one IP, which is common on mobile networks.
const LIMITS = { view: 20, share: 10 };
const WINDOW_MS = 60 * 60_000;

async function mayCount(kind: keyof typeof LIMITS, slug: unknown): Promise<boolean> {
  // The argument comes straight from the client and ends up in a Redis key.
  if (typeof slug !== "string" || !/^[\w-]{1,200}$/.test(slug)) return false;
  const ip = getClientIp(await headers());
  return (await checkRateLimit(`article-${kind}:${slug}:${ip}`, LIMITS[kind], WINDOW_MS)).success;
}

export async function trackArticleViewAction(slug: string) {
  if (await mayCount("view", slug)) await incrementArticleView(slug);
}

export async function trackArticleShareAction(slug: string) {
  if (await mayCount("share", slug)) await incrementArticleShare(slug);
}
