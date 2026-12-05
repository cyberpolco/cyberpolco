"use client";

import { createContext, useContext } from "react";
import { PORTAL_MESSAGES, type PortalLocale, type PortalMessages } from "@/lib/i18n/portal-messages";

const PortalI18nContext = createContext<PortalLocale>("en");

// Set once in app/admin/layout.tsx: the learner's chosen language, "en" for staff.
export function PortalI18nProvider({ locale, children }: { locale: PortalLocale; children: React.ReactNode }) {
  return <PortalI18nContext.Provider value={locale}>{children}</PortalI18nContext.Provider>;
}

export function usePortalI18n(): { locale: PortalLocale; t: PortalMessages } {
  const locale = useContext(PortalI18nContext);
  return { locale, t: PORTAL_MESSAGES[locale] };
}
