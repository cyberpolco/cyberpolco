import { describe, expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { ROLES } from "@/lib/auth/roles";
import { contactSchema } from "@/lib/validation/schemas";
import { services } from "@/lib/content/services";
import { SERVICE_ICONS } from "@/lib/content/service-icons";
import { hasServiceIllustration } from "@/components/services/ServiceIllustration";

const wheres: (SQL | undefined)[] = [];
vi.mock("@/lib/db/client", () => {
  const where = (condition?: SQL) => {
    wheres.push(condition);
    return Promise.resolve([]);
  };
  return {
    db: {
      select: () => ({ from: () => ({ where }) }),
      update: () => ({ set: () => ({ where }) }),
    },
  };
});

const { inquiryTopicLimit, topicForService } = await import("./inquiries-topic");
const { getInquiries, getUnreadInquiriesCount, markInquiryRead } = await import("@/lib/db/inquiries");

function lastWhere() {
  const condition = wheres.at(-1);
  return condition ? new PgDialect().sqlToQuery(condition) : undefined;
}

describe("teachers and inquiries", () => {
  it("limits teachers, and only teachers, to Academy inquiries", () => {
    expect(ROLES.filter((role) => inquiryTopicLimit(role) === "academy")).toEqual(["teacher"]);
    expect(ROLES.filter((role) => inquiryTopicLimit(role) === undefined)).toHaveLength(ROLES.length - 1);
  });

  it("applies the limit to the list, the unread count and mark-as-read", async () => {
    const limit = inquiryTopicLimit("teacher");
    for (const run of [
      () => getInquiries(limit),
      () => getUnreadInquiriesCount(limit),
      () => markInquiryRead("inquiry-1", true, limit),
    ]) {
      await run();
      expect(lastWhere()?.sql).toContain('"inquiries"."topic" =');
      expect(lastWhere()?.params).toContain("academy");
    }
  });

  it("leaves the list unfiltered for other roles", async () => {
    await getInquiries(inquiryTopicLimit("super_admin"));
    expect(lastWhere()).toBeUndefined();
  });
});

describe("contact form topic", () => {
  const { topic } = contactSchema.shape;
  it("requires a choice, and treats a missing field as general", () => {
    expect(topic.safeParse("").success).toBe(false);
    expect(topic.parse(undefined)).toBe("general");
    expect(topic.parse("academy")).toBe("academy");
  });
});

describe("service pages", () => {
  it("preselects a different topic for each service, never the Academy one", () => {
    const topics = services.map((s) => topicForService(s.slug));
    expect(new Set(topics).size).toBe(services.length);
    expect(topics).not.toContain("academy");
  });

  it("falls back to general for services added in the CMS", () => {
    expect(topicForService("something-new")).toBe("general");
  });

  it("has an icon and an illustration for every service", () => {
    for (const s of services) {
      expect(SERVICE_ICONS[s.icon]).toBeDefined();
      expect(hasServiceIllustration(s.slug)).toBe(true);
    }
  });
});
