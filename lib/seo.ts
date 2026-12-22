// The www address is the one the site is served from; the bare domain
// redirects to it, so links and search engine tags must use www.
export const BASE_URL = "https://www.cyberpolco.com";

/** A page's Metadata `alternates`: its own canonical URL, plus the same page in each locale. */
export function localeAlternates(path: string, locale: "fr" | "en") {
  const suffix = path ? `/${path}` : "";
  const languages = {
    fr: `${BASE_URL}/fr${suffix}`,
    en: `${BASE_URL}/en${suffix}`,
  };
  return { canonical: languages[locale], languages };
}
