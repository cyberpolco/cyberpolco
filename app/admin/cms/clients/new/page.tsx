import { requireRole } from "@/lib/auth/rbac";
import ClientLogoForm from "@/app/admin/cms/clients/_components/ClientLogoForm";
import BackLink from "@/app/admin/_components/BackLink";

export default async function NewClientLogoPage() {
  await requireRole(["super_admin", "content_editor"]);

  return (
    <div>
      <BackLink href="/admin/cms/clients" label="Back to Clients & partners" />
      <h1 className="mt-4 text-2xl font-bold text-brand-dark dark:text-white">Add a client or partner</h1>
      <div className="mt-6">
        <ClientLogoForm />
      </div>
    </div>
  );
}
