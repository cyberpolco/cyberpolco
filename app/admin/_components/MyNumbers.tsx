import { getSession } from "@/lib/auth/rbac";
import { myNumbers } from "@/lib/messaging/my-phone";
import MyNumbersForm from "./MyNumbersForm";

/** Mobile money, SMS and WhatsApp numbers of the signed-in person. */
export default async function MyNumbers() {
  const session = await getSession();
  const mine = session ? await myNumbers(session) : undefined;
  return mine ? <MyNumbersForm own={mine.own} main={mine.main} /> : null;
}
