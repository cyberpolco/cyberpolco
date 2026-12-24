import { describe, expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { ROLES } from "@/lib/auth/roles";
import { contactSchema } from "@/lib/validation/schemas";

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

const { inquiryTopicLimit } = await import("./inquiries-topic");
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
