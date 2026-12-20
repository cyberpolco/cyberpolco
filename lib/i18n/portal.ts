import { cookies } from "next/headers";
import { getSession } from "@/lib/auth/rbac";
import { getLoginLocale } from "@/lib/auth/login-locale";
import { getStarlinkClientById } from "@/lib/db/starlink";
import { PORTAL_MESSAGES, type PortalLocale, type PortalMessages } from "./portal-messages";

// Set by the portal's FR/EN switch (setPortalLocaleAction) and cleared on
// logout, so it only ever reflects the choice of whoever is signed in here.
export const PORTAL_LOCALE_COOKIE = "cp_portal_locale";

function asLocale(value: string | undefined): PortalLocale | undefined {
  return value === "fr" || value === "en" ? value : undefined;
}

// Staff pages stay in English. Viewers see their pages in their language:
// - Starlink clients: what they picked with the FR/EN switch, else the
//   language the super admin set on their client record.
// - Learners: next-intl's NEXT_LOCALE cookie, the same one the public site
//   and the login page use (so the language they browsed or registered in
//   carries over), changed with the FR/EN switch.
export async function getPortalLocale(): Promise<PortalLocale> {
  const session = await getSession();
  if (session?.role !== "viewer") return "en";

  if (session.viewerType === "starlink_client") {
    const chosen = asLocale((await cookies()).get(PORTAL_LOCALE_COOKIE)?.value);
    if (chosen) return chosen;
    const client = session.linkedId ? await getStarlinkClientById(session.linkedId) : undefined;
    return client?.locale ?? (await getLoginLocale());
  }
  return getLoginLocale();
}

export async function getPortalI18n(): Promise<{ locale: PortalLocale; t: PortalMessages }> {
  const locale = await getPortalLocale();
  return { locale, t: PORTAL_MESSAGES[locale] };
}
