import { describe, expect, it } from "vitest";
import { SAMPLE_VARS, sampleEmail } from "./sample-vars";
import { TEMPLATE_KEYS, TEMPLATE_REGISTRY } from "./template-registry";

describe("SAMPLE_VARS", () => {
  it("has a value for every variable any template declares", () => {
    const missing = TEMPLATE_KEYS.flatMap((k) => TEMPLATE_REGISTRY[k].variables).filter((v) => !(v in SAMPLE_VARS));
    expect(missing).toEqual([]);
  });
});

describe("SMS backup texts", () => {
  it.each(["starlink_due_today_text", "starlink_overdue_text"] as const)("%s fits in one SMS", (key) => {
    const { defaultFr, defaultEn } = TEMPLATE_REGISTRY[key];
    for (const locale of ["fr", "en"] as const) {
      expect(sampleEmail(key, { fr: defaultFr, en: defaultEn }, locale).body.length).toBeLessThanOrEqual(160);
    }
  });
});

describe("sampleEmail", () => {
  const draft = { fr: { subject: "Bonjour {{name}}", body: "<p>FR {{name}}</p>" }, en: { subject: "Hi {{name}}", body: "<p>EN {{name}}</p>" } };

  it("fills in the chosen language", () => {
    expect(sampleEmail("contact_ack", draft, "en")).toEqual({ subject: "Hi Ada Mbuyi", body: "<p>EN Ada Mbuyi</p>" });
  });

  it("stacks both languages for the bilingual Starlink reminder", () => {
    expect(sampleEmail("starlink_reminder", draft, "en").body).toBe("<p>FR Ada Mbuyi</p><hr /><p>EN Ada Mbuyi</p>");
  });

  it("leaves an unknown variable visible so a typo shows in the preview", () => {
    expect(sampleEmail("contact_ack", { ...draft, en: { subject: "x", body: "{{nmae}}" } }, "en").body).toBe("{{nmae}}");
  });
});
