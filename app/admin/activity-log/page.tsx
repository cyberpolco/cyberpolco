import Link from "next/link";
import { requireRole } from "@/lib/auth/rbac";
import { ROLE_LABELS, type Role } from "@/lib/auth/roles";
import { getActivity } from "@/lib/db/activity-log";
import { ACTIVITY_LABELS, isActivityAction } from "@/lib/activity/actions";

const FIELD_CLASS =
  "rounded-lg border border-black/10 bg-white px-3 py-2 text-sm text-brand-dark outline-none focus:border-brand-blue dark:border-white/15 dark:bg-brand-dark-2 dark:text-white";
const PAGE_LINK_CLASS =
  "rounded-full border border-black/10 px-4 py-2 text-sm font-semibold text-brand-dark dark:border-white/15 dark:text-white";

// UTC, so entries read the same for everyone and match the server logs.
function formatUtc(iso: string): string {
  const [date, time] = iso.split("T");
  return `${date.split("-").reverse().join("-")} ${time.slice(0, 8)}`;
}

export default async function ActivityLogPage({
  searchParams,
}: {
  searchParams: Promise<{ action?: string | string[]; q?: string | string[]; page?: string | string[] }>;
}) {
  await requireRole(["super_admin"]);
  const params = await searchParams;
  const action = typeof params.action === "string" && isActivityAction(params.action) ? params.action : undefined;
  const search = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const page = Math.min(Math.max(Math.trunc(Number(params.page)) || 1, 1), 10_000);
  const { entries, hasMore } = await getActivity({ action, search, page });

  function pageHref(target: number): string {
    const query = new URLSearchParams();
    if (action) query.set("action", action);
    if (search) query.set("q", search);
    query.set("page", String(target));
    return `/admin/activity-log?${query}`;
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-brand-dark dark:text-white">Activity log</h1>
      <p className="mt-1 text-brand-gray dark:text-white/60">
        Logins and important actions. Entries can&apos;t be changed, and are deleted automatically after 12 months.
      </p>

      <form className="mt-6 flex flex-wrap items-center gap-3">
        <input
          type="search"
          name="q"
          defaultValue={search}
          aria-label="Search"
          placeholder="Search person, target or IP..."
          className={`${FIELD_CLASS} w-full max-w-xs`}
        />
        <select name="action" defaultValue={action ?? ""} aria-label="Action" className={FIELD_CLASS}>
          <option value="">All actions</option>
          {Object.entries(ACTIVITY_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <button type="submit" className="rounded-full bg-brand-blue px-4 py-2 text-sm font-semibold text-white">
          Filter
        </button>
        {(action || search) && (
          <Link href="/admin/activity-log" className="text-sm font-medium text-brand-blue">
            Clear filters
          </Link>
        )}
      </form>

      <div className="mt-4 overflow-x-auto rounded-2xl border border-black/5 bg-white dark:border-white/10 dark:bg-brand-dark-2">
        <table className="w-full text-left text-sm">
          <thead className="bg-brand-dark-2/5 text-xs uppercase tracking-wide text-brand-gray dark:bg-white/5 dark:text-white/60">
            <tr>
              <th className="px-5 py-3">When (UTC)</th>
              <th className="px-5 py-3">Who</th>
              <th className="px-5 py-3">Action</th>
              <th className="px-5 py-3">Target</th>
              <th className="px-5 py-3">IP address</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id} className="border-t border-black/5 align-top dark:border-white/10">
                <td className="whitespace-nowrap px-5 py-3 text-brand-gray dark:text-white/60">{formatUtc(e.at)}</td>
                <td className="px-5 py-3 text-brand-dark dark:text-white">
                  {e.actorEmail ?? "Not logged in"}
                  {e.actorRole && (
                    <span className="block text-xs text-brand-gray dark:text-white/60">
                      {ROLE_LABELS[e.actorRole as Role] ?? e.actorRole}
                    </span>
                  )}
                </td>
                <td className="px-5 py-3 font-medium text-brand-dark dark:text-white">
                  {isActivityAction(e.action) ? ACTIVITY_LABELS[e.action] : e.action}
                  {e.details && (
                    <span className="block text-xs font-normal text-brand-gray dark:text-white/60">{e.details}</span>
                  )}
                </td>
                <td className="px-5 py-3 text-brand-gray dark:text-white/60">{e.target ?? e.targetId ?? "—"}</td>
                <td className="px-5 py-3 text-brand-gray dark:text-white/60">{e.ip ?? "—"}</td>
              </tr>
            ))}
            {entries.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-brand-gray dark:text-white/60">
                  {action || search || page > 1 ? "No entries match." : "Nothing recorded yet."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {(page > 1 || hasMore) && (
        <div className="mt-4 flex items-center justify-between">
          {page > 1 ? (
            <Link href={pageHref(page - 1)} className={PAGE_LINK_CLASS}>
              Newer
            </Link>
          ) : (
            <span />
          )}
          {hasMore && (
            <Link href={pageHref(page + 1)} className={PAGE_LINK_CLASS}>
              Older
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
