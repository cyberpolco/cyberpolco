import { getSession } from "@/lib/auth/rbac";
import { getLoginLocale } from "@/lib/auth/login-locale";
import { PORTAL_MESSAGES, type PortalLocale, type PortalMessages } from "./portal-messages";

// Learners see their pages in the language they chose: next-intl's
// NEXT_LOCALE cookie, the same one the public site and the login page use
// (so the language they browsed or registered in carries over), changed
// with the FR/EN switch. Staff pages stay in English.
export async function getPortalLocale(): Promise<PortalLocale> {
  const session = await getSession();
  const isLearner = session?.role === "viewer" && session.viewerType === "academy_student";
  return isLearner ? getLoginLocale() : "en";
}

export async function getPortalI18n(): Promise<{ locale: PortalLocale; t: PortalMessages }> {
  const locale = await getPortalLocale();
  return { locale, t: PORTAL_MESSAGES[locale] };
}
