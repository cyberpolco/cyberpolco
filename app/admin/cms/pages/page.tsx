import { redirect } from "next/navigation";

// The Pages hub was merged into the main CMS hub (app/admin/cms/page.tsx);
// kept as a redirect so old bookmarks still land somewhere useful.
export default function PagesListPage() {
  redirect("/admin/cms");
}
