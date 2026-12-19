import { notFound } from "next/navigation";
import { getClientLogoById } from "@/lib/db/client-logos";
import { requireRole } from "@/lib/auth/rbac";
import ClientLogoForm from "@/app/admin/cms/clients/_components/ClientLogoForm";
import BackLink from "@/app/admin/_components/BackLink";

export default async function EditClientLogoPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole(["super_admin", "content_editor"]);

  const { id } = await params;
  const logo = await getClientLogoById(id);
  if (!logo) notFound();

  return (
    <div>
      <BackLink href="/admin/cms/clients" label="Back to Clients & partners" />
      <h1 className="mt-4 text-2xl font-bold text-brand-dark dark:text-white">Edit {logo.name}</h1>
      <div className="mt-6">
        <ClientLogoForm logo={logo} />
      </div>
    </div>
  );
}
