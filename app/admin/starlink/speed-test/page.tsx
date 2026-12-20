import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/rbac";
import { getPortalI18n } from "@/lib/i18n/portal";
import SpeedTestRunner from "./_components/SpeedTestRunner";

export default async function SpeedTestPage() {
  const session = await getSession();
  if (session?.role !== "viewer" || session.viewerType !== "starlink_client") redirect("/admin/dashboard");
  const { t } = await getPortalI18n();

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center text-center">
      <h1 className="text-2xl font-bold text-brand-dark dark:text-white">{t.starlink.speedTest.title}</h1>
      <p className="mt-1 text-brand-gray dark:text-white/60">{t.starlink.speedTest.subtitle}</p>

      <div className="mt-6 w-full max-w-2xl">
        <SpeedTestRunner />
      </div>
    </div>
  );
}
