import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/rbac";
import { ADMIN_COOKIE_NAME } from "@/lib/auth/session";

// A path rather than a full URL: the server may know itself by another host
// name than the browser does, and the browser refuses to follow an in-app
// navigation to a different host.
function redirectTo(path: string) {
  return new NextResponse(null, { status: 307, headers: { Location: path, "Cache-Control": "no-store" } });
}

/**
 * Where pages send someone whose session no longer works. proxy.ts only
 * checks the cookie's signature, so it would bounce a revoked but unexpired
 * session from the login page back to the dashboard forever; Server
 * Components can't delete cookies, so that happens here.
 */
export async function GET() {
  // A working session is left alone, so a link here can't sign anyone out.
  if (await getSession()) return redirectTo("/admin/dashboard");

  const response = redirectTo("/admin/login?ended=1");
  response.cookies.delete(ADMIN_COOKIE_NAME);
  return response;
}
