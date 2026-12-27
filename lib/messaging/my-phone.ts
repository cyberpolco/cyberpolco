import type { SessionPayload } from "@/lib/auth/session";
import { getAcademyEnrollmentById } from "@/lib/db/academy";
import { getStarlinkClientById } from "@/lib/db/starlink";
import { getUserById } from "@/lib/db/users";
import { effectiveNumbers, type OwnNumbers } from "./own-numbers";

export type MyNumbers = {
  audience: "staff" | "client";
  /** The number on their account, or on their client or student record. */
  main: string | null;
  own: OwnNumbers;
  /** What each use ends up with; undefined when there is no usable number. */
  numbers: ReturnType<typeof effectiveNumbers>;
};

export async function myNumbers(session: SessionPayload): Promise<MyNumbers | undefined> {
  const user = await getUserById(session.userId);
  if (!user) return undefined;
  const own = { momoPhone: user.momoPhone, smsPhone: user.smsPhone, whatsappPhone: user.whatsappPhone };

  let main = user.phone;
  if (user.role === "viewer") {
    if (!user.linkedId) return undefined;
    const record =
      user.viewerType === "starlink_client"
        ? await getStarlinkClientById(user.linkedId)
        : await getAcademyEnrollmentById(user.linkedId);
    main = record?.phone ?? null;
  }
  return { audience: user.role === "viewer" ? "client" : "staff", main, own, numbers: effectiveNumbers(own, main) };
}
