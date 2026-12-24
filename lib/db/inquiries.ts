import { and, count, eq } from "drizzle-orm";
import { db } from "./client";
import { inquiries as inquiriesTable } from "./schema";
import type { InquiryTopic } from "@/lib/inquiries-topic";
import { monthlyTrend } from "@/lib/utils/monthly-trend";

export type Inquiry = {
  id: string;
  name: string;
  company: string;
  position: string;
  email: string;
  subject: string;
  message: string;
  topic: InquiryTopic;
  createdAt: string;
  read: boolean;
};

// In the functions below, `topic` limits them to that topic's inquiries. Pass
// inquiryTopicLimit(session.role) whenever acting for a signed-in user.
function hasTopic(topic?: InquiryTopic) {
  return topic ? eq(inquiriesTable.topic, topic) : undefined;
}

export async function getInquiries(topic?: InquiryTopic): Promise<Inquiry[]> {
  const items = await db.select().from(inquiriesTable).where(hasTopic(topic));
  return items.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function addInquiry(
  inquiry: Omit<Inquiry, "id" | "createdAt" | "read">
): Promise<Inquiry> {
  const [record] = await db
    .insert(inquiriesTable)
    .values({
      ...inquiry,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      read: false,
    })
    .returning();
  return record;
}

export async function markInquiryRead(id: string, read: boolean, topic?: InquiryTopic): Promise<void> {
  await db
    .update(inquiriesTable)
    .set({ read })
    .where(and(eq(inquiriesTable.id, id), hasTopic(topic)));
}

export async function deleteInquiry(id: string): Promise<void> {
  await db.delete(inquiriesTable).where(eq(inquiriesTable.id, id));
}

export async function getUnreadInquiriesCount(topic?: InquiryTopic): Promise<number> {
  const [row] = await db
    .select({ value: count() })
    .from(inquiriesTable)
    .where(and(eq(inquiriesTable.read, false), hasTopic(topic)));
  return row?.value ?? 0;
}

export type InquiriesStats = {
  readBreakdown: { label: string; value: number }[];
  perMonth: { label: string; value: number }[];
};

export function computeInquiriesStats(inquiries: Inquiry[]): InquiriesStats {
  return {
    readBreakdown: [
      { label: "Read", value: inquiries.filter((i) => i.read).length },
      { label: "Unread", value: inquiries.filter((i) => !i.read).length },
    ],
    perMonth: monthlyTrend(inquiries),
  };
}

export async function getInquiriesStats(): Promise<InquiriesStats> {
  return computeInquiriesStats(await getInquiries());
}
