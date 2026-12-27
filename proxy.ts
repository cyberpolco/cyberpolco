import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";
import { routing } from "@/i18n/routing";
import { ADMIN_COOKIE_NAME, verifySessionToken } from "@/lib/auth/session";
import { isRouteAllowed } from "@/lib/auth/roles";
import { pendingAgreement } from "@/lib/policy/agreement";
import { newNonce, portalCsp } from "@/lib/security/csp";

const intlProxy = createMiddleware(routing);

const OPEN_PAGES = new Set(["/admin/forgot-password", "/admin/reset-password", "/admin/session-ended"]);

export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Admin area: guard everything except /admin/login. Segment-bound check —
  // pathname.startsWith("/admin") would also match bot-scan paths like
  // "/admin.php", redirecting them to the real login page instead of
  // letting them 404 through the locale router below.
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    // The reset pages are reached from a "forgot password" email, usually
    // with no session at all — and harmless with one. session-ended clears a
    // cookie that still looks valid here. No redirect below applies to them.
    if (OPEN_PAGES.has(pathname)) return withPortalCsp(request);

    const isLoginPage = pathname === "/admin/login";
    // Signature only: whether the session was ended since is checked by
    // getSession, in every page and action.
    const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
    const session = verifySessionToken(token);

    if (!session.valid && !isLoginPage) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
    if (session.valid && isLoginPage) {
      return NextResponse.redirect(new URL("/admin/dashboard", request.url));
    }

    if (session.valid) {
      const isChangePasswordPage = pathname === "/admin/change-password";

      if (session.mustChangePassword && !isChangePasswordPage) {
        return NextResponse.redirect(new URL("/admin/change-password", request.url));
      }
      if (!session.mustChangePassword && isChangePasswordPage) {
        return NextResponse.redirect(new URL("/admin/dashboard", request.url));
      }
      // Staff agree to the security policy first, learners to the terms. Only when
      // opening a page, so a form being saved isn't lost to the redirect.
      const isRead = request.method === "GET" || request.method === "HEAD";
      const agreement = session.mustChangePassword ? null : pendingAgreement(session);
      if (agreement && isRead && pathname !== agreement.path) {
        return NextResponse.redirect(new URL(agreement.path, request.url));
      }
      if (!isRouteAllowed(pathname, session.role)) {
        return NextResponse.redirect(new URL("/admin/dashboard", request.url));
      }
    }

    return withPortalCsp(request);
  }

  // Everything else (public site) goes through locale routing
  return intlProxy(request);
}

/**
 * Lets the portal page through with a fresh nonce. Next.js reads it from the
 * request's CSP header and puts it on its own scripts; the browser gets the
 * same policy and runs nothing else.
 */
function withPortalCsp(request: NextRequest): NextResponse {
  const csp = portalCsp(newNonce(), process.env.NODE_ENV === "development");
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  // Deliberately not the common `.*\..*` catch-all some next-intl examples
  // use for "skip static files" — that also matches bot-scan paths like
  // `/admin.php`, which then skip this proxy entirely and hit
  // app/[locale]/page.tsx with locale="admin.php", crashing instead of
  // 404ing. List the site's actual static extensions instead.
  matcher: [
    "/((?!api|_next|_vercel|.*\\.(?:ico|png|jpg|jpeg|svg|webp|gif|css|js|txt|xml|json|woff2?|ttf)$).*)",
  ],
};
