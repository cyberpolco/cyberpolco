"use client";

import Link from "next/link";
import { Pencil } from "lucide-react";
import { FilterBar, useListFilter } from "@/app/admin/_components/ListFilter";
import DeleteButton from "@/app/admin/_components/DeleteButton";
import HelpRequestBadge from "@/app/admin/starlink/_components/HelpRequestBadge";
import { deleteStarlinkClientAction } from "@/lib/actions/starlink";
import type { StarlinkClient, StarlinkSite } from "@/lib/db/starlink";

// Only what the table shows: everything passed here reaches the browser.
type ClientRow = Pick<StarlinkClient, "id" | "clientId" | "name"> & {
  sites: Pick<StarlinkSite, "id" | "siteName" | "kitClientId">[];
  /** See HelpRequestBadge. */
  openReports: string[];
};

export default function StarlinkClientsTable({
  clients,
  pendingTargetIds,
  canDelete,
}: {
  clients: ClientRow[];
  pendingTargetIds: Set<string>;
  canDelete: boolean;
}) {
  const items = clients.map((c) => ({
    id: c.id,
    text: [c.name, c.clientId, ...c.sites.flatMap((s) => [s.siteName, s.kitClientId])].join(" "),
  }));
  const filter = useListFilter(items, []);
  const filtered = clients.filter((c) => filter.visible.has(c.id));

  return (
    <div>
      <FilterBar
        filter={filter}
        selects={[]}
        placeholder="Search by name, Client ID, site or Site ID"
        shown={filtered.length}
        total={clients.length}
      />

      <div className="mt-4 overflow-hidden rounded-2xl border border-black/5 dark:border-white/10 bg-white dark:bg-brand-dark-2">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-brand-dark-2/5 dark:bg-white/5 text-xs uppercase tracking-wide text-brand-gray dark:text-white/60">
              <tr>
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">Client ID</th>
                <th className="px-5 py-3">Sites</th>
                <th className="px-5 py-3">Site IDs</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => {
                return (
                <tr key={c.id} className="border-t border-black/5 dark:border-white/10">
                  <td className="px-5 py-3 font-medium text-brand-dark dark:text-white">
                    {c.name}
                    {pendingTargetIds.has(c.id) && (
                      <span className="ml-2 rounded-full bg-status-warning/15 px-2 py-0.5 text-xs font-semibold text-status-warning">
                        Pending review
                      </span>
                    )}
                    <HelpRequestBadge openReports={c.openReports} />
                  </td>
                  <td className="px-5 py-3 text-brand-gray dark:text-white/60">{c.clientId}</td>
                  <td className="px-5 py-3 text-brand-gray dark:text-white/60">{c.sites.length}</td>
                  <td className="px-5 py-3 font-mono text-xs text-brand-gray dark:text-white/60">
                    {c.sites.map((s) => s.kitClientId).filter(Boolean).join(", ") || "—"}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end gap-3">
                      <Link href={`/admin/starlink/${c.id}/edit`} className="text-brand-blue">
                        <Pencil size={16} />
                      </Link>
                      {canDelete && (
                        <DeleteButton
                          action={deleteStarlinkClientAction}
                          id={c.id}
                          confirmTitle="Delete this client?"
                          confirmBody={`"${c.name}" and its sites will be permanently removed.`}
                        />
                      )}
                    </div>
                  </td>
                </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-brand-gray dark:text-white/60">
                    {clients.length === 0 ? "No Starlink clients yet." : "Nothing matches."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
