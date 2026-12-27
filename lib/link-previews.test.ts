import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { services } from "@/lib/content/services";
import { linkPreview, servicePreviewName } from "./link-previews";

const PAGES = ["home", "about", "services", "academy", "careers", "achievements", "articles", "contact", "donate", "verify", "privacy", "refunds", "terms"] as const;

describe("linkPreview", () => {
  it("has an image in each language for every page and service", () => {
    for (const name of [...PAGES, ...services.map((s) => servicePreviewName(s.slug))]) {
      for (const locale of ["fr", "en"] as const) {
        const [image] = linkPreview(name, locale, "").openGraph!.images as { url: string }[];
        expect(existsSync(`public${image.url}`), image.url).toBe(true);
      }
    }
  });

  it("uses the services image for a service without its own", () => {
    expect(servicePreviewName("added-later")).toBe("services");
    expect(servicePreviewName("cybersecurity")).toBe("service-cybersecurity");
  });
});
