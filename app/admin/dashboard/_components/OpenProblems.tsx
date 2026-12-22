import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import SubmitButton from "@/app/admin/_components/SubmitButton";
import { resolveProblemAction } from "@/lib/actions/problems";
import type { Problem } from "@/lib/db/problems";
import { formatProblemTime } from "@/lib/problems/email";

const MAX_SHOWN = 20;

/** Super admins only: what failed in the background and isn't dealt with yet. */
export default function OpenProblems({ problems }: { problems: Problem[] }) {
  if (problems.length === 0) return null;
  return (
    <section className="mt-8 rounded-2xl border border-status-critical/30 bg-white p-5 dark:bg-brand-dark-2">
      <h2 className="flex items-center gap-2 text-lg font-bold text-brand-dark dark:text-white">
        <AlertTriangle size={20} className="text-status-critical" /> Problems to look at ({problems.length})
      </h2>
      <ul className="mt-2 divide-y divide-black/5 dark:divide-white/10">
        {problems.slice(0, MAX_SHOWN).map((p) => (
          <li key={p.id} className="flex flex-wrap items-start justify-between gap-3 py-4">
            <div className="min-w-0 flex-1 basis-72">
              <p className="font-semibold text-brand-dark dark:text-white">{p.title}</p>
              <p className="mt-1 break-words text-sm text-brand-gray dark:text-white/60">{p.details}</p>
              <p className="mt-1 text-xs text-brand-gray dark:text-white/60">
                {formatProblemTime(p.lastAt)} (Kinshasa)
                {p.count > 1 && ` · happened ${p.count} times`} ·{" "}
                <Link href={p.link} className="font-medium text-brand-blue">
                  Open the page
                </Link>
              </p>
            </div>
            <form action={resolveProblemAction}>
              <input type="hidden" name="id" value={p.id} />
              <SubmitButton variant="compact">Mark as resolved</SubmitButton>
            </form>
          </li>
        ))}
      </ul>
      {problems.length > MAX_SHOWN && (
        <p className="text-sm text-brand-gray dark:text-white/60">
          And {problems.length - MAX_SHOWN} more, shown as you resolve these.
        </p>
      )}
    </section>
  );
}
