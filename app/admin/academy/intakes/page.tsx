import { redirect } from "next/navigation";

// Intakes moved inside each course. Kept for old links.
export default function IntakesPage() {
  redirect("/admin/academy/courses");
}
