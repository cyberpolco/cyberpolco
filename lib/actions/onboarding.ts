"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession, leaveEndedSession } from "@/lib/auth/rbac";
import { markOnboarded } from "@/lib/db/users";

/** The last step of the walkthrough was reached: the portal opens, for good. */
export async function finishWalkthroughAction(): Promise<void> {
  const session = await getSession();
  if (!session) return leaveEndedSession();
  await markOnboarded(session.userId);
  revalidatePath("/admin", "layout");
  redirect("/admin/dashboard");
}
