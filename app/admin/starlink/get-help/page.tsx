import { redirect } from "next/navigation";
import { CheckCircle2, MapPin } from "lucide-react";
import { getSession } from "@/lib/auth/rbac";
import { getStarlinkClientById } from "@/lib/db/starlink";
import { requestTechnicianHelpAction } from "@/lib/actions/starlink";
import { formatDateTime } from "@/lib/utils/date-format";
import { getPortalI18n } from "@/lib/i18n/portal";
import HelpRequestButton from "./_components/HelpRequestButton";

export default async function GetHelpPage() {
  const session = await getSession();
  if (session?.role !== "viewer" || session.viewerType !== "starlink_client") redirect("/admin/dashboard");

  const client = session.linkedId ? await getStarlinkClientById(session.linkedId) : undefined;
  const { t } = await getPortalI18n();
  const s = t.starlink;

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center text-center">
      <h1 className="text-2xl font-bold text-brand-dark dark:text-white">{s.help.title}</h1>

      <p className="mt-2 max-w-md text-brand-gray dark:text-white/60">{s.help.subtitle}</p>

      {!client ? (
        <p className="mt-8 max-w-md rounded-2xl border border-dashed border-black/15 dark:border-white/15 p-6 text-sm text-brand-gray dark:text-white/60">
          {s.notLinked}
        </p>
      ) : client.sites.length === 0 ? (
        <p className="mt-8 max-w-md rounded-2xl border border-dashed border-black/15 dark:border-white/15 p-6 text-sm text-brand-gray dark:text-white/60">
          {s.noSites}
        </p>
      ) : (
        // One card per kit, so a client with several sites asks for help on
        // the right one (each card names the site and its kit ID).
        <div className="mt-10 flex w-full max-w-6xl flex-wrap justify-center gap-5">
          {client.sites.map((site) => (
            <div
              key={site.id}
              className="flex w-full max-w-sm flex-col items-center rounded-2xl border border-black/5 bg-white p-6 sm:w-72 dark:border-white/10 dark:bg-brand-dark-2"
            >
              <div className="mb-4 flex items-center gap-2 text-brand-dark dark:text-white">
                <MapPin size={16} className="shrink-0 text-brand-blue" />
                <p className="font-semibold">{site.siteName}</p>
              </div>
              {site.kitClientId && (
                <p className="-mt-3 mb-4 font-mono text-xs text-brand-gray dark:text-white/60">
                  {s.myInfo.siteId}: {site.kitClientId}
                </p>
              )}

              {site.helpRequestedAt ? (
                <div className="flex flex-col items-center">
                  <div className="flex h-32 w-32 items-center justify-center rounded-full bg-status-good/15">
                    <CheckCircle2 size={56} className="help-sent-pop-in text-status-good" />
                  </div>
                  <p className="mt-4 max-w-[14rem] text-xs font-medium text-brand-dark dark:text-white">
                    {s.help.sent(formatDateTime(site.helpRequestedAt))}
                  </p>
                </div>
              ) : (
                <form action={requestTechnicianHelpAction}>
                  <input type="hidden" name="siteId" value={site.id} />
                  <HelpRequestButton />
                </form>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
