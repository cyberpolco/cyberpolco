import { NextRequest, NextResponse } from "next/server";
import { unsubscribeByToken } from "@/lib/db/article-subscribers";

// One-click unsubscribe (RFC 8058): mail apps POST here from the
// List-Unsubscribe header on article emails. The link inside the email
// goes to the /[locale]/articles/unsubscribe page instead.
export async function POST(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  const ok = await unsubscribeByToken(token);
  return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
}
