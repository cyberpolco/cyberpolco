import { redirect } from "next/navigation";

// Moved: old links and bookmarks still lead here.
export default function GetHelpPage() {
  redirect("/admin/report-issue");
}
