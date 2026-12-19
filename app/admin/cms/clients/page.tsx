import Image from "next/image";
import Link from "next/link";
import { Plus, Pencil, Eye, EyeOff, ChevronUp, ChevronDown, ExternalLink, Type } from "lucide-react";
import { getClientLogos } from "@/lib/db/client-logos";
import { getPendingChanges } from "@/lib/db/pending-changes";
import { latestChangeByTargetId } from "@/lib/pending-changes/review";
import {
  deleteClientLogoAction,
  moveClientLogoAction,
  toggleClientLogoVisibilityAction,
} from "@/lib/actions/client-logos";
import { requireRole } from "@/lib/auth/rbac";
import BackLink from "@/app/admin/_components/BackLink";
import DeleteButton from "@/app/admin/_components/DeleteButton";
import ChangeStatusBadge from "@/app/admin/pending-changes/_components/ChangeStatusBadge";

const iconButton =
  "flex h-8 w-8 items-center justify-center rounded-lg text-brand-gray hover:bg-black/5 hover:text-brand-dark disabled:opacity-30 dark:text-white/60 dark:hover:bg-white/10 dark:hover:text-white";

export default async function AdminClientLogosPage({
  searchParams,
}: {
  searchParams: Promise<{ pending?: string }>;
}) {
  await requireRole(["super_admin", "content_editor"]);
  const { pending } = await searchParams;

  const [logos, allChanges] = await Promise.all([getClientLogos(), getPendingChanges()]);
  const latestChangeById = latestChangeByTargetId(allChanges.filter((c) => c.targetTable === "client_logo"));
  const visibleCount = logos.filter((l) => l.visible).length;

  return (
    <div>
      <BackLink href="/admin/cms" label="Back to CMS" />

      {pending === "1" && (
        <div className="mt-4 rounded-xl bg-brand-blue/10 p-4 text-sm text-brand-dark dark:text-white">
          Your changes have been submitted for super_admin approval.
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-brand-dark dark:text-white">Clients &amp; partners</h1>
          <p className="mt-1 text-sm text-brand-gray dark:text-white/60">
            The scrolling logo strip on the homepage. {visibleCount} of {logos.length} shown on the site.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/cms/pages/home#clients"
            className="flex items-center gap-2 rounded-full border border-black/10 px-4 py-2 text-sm font-semibold text-brand-dark dark:border-white/15 dark:text-white"
          >
            <Type size={16} /> Edit section title
          </Link>
          <Link
            href="/admin/cms/clients/new"
            className="flex items-center gap-2 rounded-full bg-brand-red px-4 py-2 text-sm font-semibold text-white"
          >
            <Plus size={16} /> Add logo
          </Link>
        </div>
      </div>

      {logos.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-black/10 p-10 text-center text-brand-gray dark:border-white/15 dark:text-white/60">
          No logos yet — the section is hidden on the homepage until you add one.
        </div>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {logos.map((logo, i) => (
            <li
              key={logo.id}
              className={`flex flex-col rounded-2xl border border-black/5 bg-white dark:border-white/10 dark:bg-brand-dark-2 ${
                logo.visible ? "" : "opacity-60"
              }`}
            >
              <div className="relative m-3 flex h-32 items-center justify-center rounded-xl bg-white p-3 ring-1 ring-black/5">
                <Image src={logo.logo} alt={logo.name} width={200} height={96} className="h-24 w-auto object-contain" />
                <span className="absolute left-2 top-2 rounded-full bg-brand-dark/80 px-2 py-0.5 text-[11px] font-semibold text-white">
                  #{i + 1}
                </span>
              </div>
              <div className="flex flex-1 flex-col px-4 pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-brand-dark dark:text-white">{logo.name}</p>
                  <span className="rounded-full bg-brand-blue/10 px-2 py-0.5 text-[11px] font-semibold capitalize text-brand-blue">
                    {logo.kind}
                  </span>
                  {!logo.visible && (
                    <span className="rounded-full bg-black/5 px-2 py-0.5 text-[11px] font-semibold text-brand-gray dark:bg-white/10 dark:text-white/60">
                      Hidden
                    </span>
                  )}
                  <ChangeStatusBadge change={latestChangeById.get(logo.id)} />
                </div>
                {logo.website && (
                  <a
                    href={logo.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 flex items-center gap-1 truncate text-xs text-brand-blue"
                  >
                    <ExternalLink size={12} /> {logo.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                  </a>
                )}

                <div className="mt-auto flex items-center justify-between border-t border-black/5 pt-3 dark:border-white/10">
                  <div className="flex gap-1">
                    <form action={moveClientLogoAction}>
                      <input type="hidden" name="id" value={logo.id} />
                      <input type="hidden" name="direction" value="up" />
                      <button type="submit" className={iconButton} disabled={i === 0} aria-label="Move earlier">
                        <ChevronUp size={16} />
                      </button>
                    </form>
                    <form action={moveClientLogoAction}>
                      <input type="hidden" name="id" value={logo.id} />
                      <input type="hidden" name="direction" value="down" />
                      <button
                        type="submit"
                        className={iconButton}
                        disabled={i === logos.length - 1}
                        aria-label="Move later"
                      >
                        <ChevronDown size={16} />
                      </button>
                    </form>
                    <form action={toggleClientLogoVisibilityAction}>
                      <input type="hidden" name="id" value={logo.id} />
                      <button
                        type="submit"
                        className={iconButton}
                        aria-label={logo.visible ? "Hide from website" : "Show on website"}
                        title={logo.visible ? "Hide from website" : "Show on website"}
                      >
                        {logo.visible ? <Eye size={16} /> : <EyeOff size={16} />}
                      </button>
                    </form>
                  </div>
                  <div className="flex items-center gap-3">
                    <Link href={`/admin/cms/clients/${logo.id}/edit`} className="text-brand-blue" aria-label="Edit">
                      <Pencil size={16} />
                    </Link>
                    <DeleteButton
                      action={deleteClientLogoAction}
                      id={logo.id}
                      confirmTitle="Delete this logo?"
                      confirmBody={`"${logo.name}" will be removed from the site. To keep it for later, hide it instead.`}
                    />
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
