import type { Metadata } from "next";
import { services } from "@/lib/content/services";

type LinkPreview =
  | "home"
  | "about"
  | "services"
  | "academy"
  | "careers"
  | "achievements"
  | "articles"
  | "contact"
  | "donate"
  | "verify"
  | "privacy"
  | "refunds"
  | "terms"
  | `service-${string}`;

/**
 * The image shown when a page's link is shared, as Metadata to spread into the
 * page's own. Next fills in the title and description from the page. Images are
 * drawn by scripts/link-previews/render.mjs.
 */
export function linkPreview(name: LinkPreview, locale: "fr" | "en", alt: string): Pick<Metadata, "openGraph" | "twitter"> {
  const image = {
    url: `/images/link-previews/${locale}/${name}.png`,
    width: 1200,
    height: 630,
    type: "image/png",
    alt,
  };
  return {
    openGraph: { images: [image] },
    twitter: { card: "summary_large_image", images: [image] },
  };
}

/** Services added from the portal have no drawing of their own: they use the services one. */
export function servicePreviewName(slug: string): LinkPreview {
  return services.some((s) => s.slug === slug) ? `service-${slug}` : "services";
}
