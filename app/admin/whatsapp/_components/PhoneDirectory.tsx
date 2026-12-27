import Link from "next/link";
import { PHONE_GROUPS, type PhoneEntry, type PhoneGroup } from "@/lib/messaging/directory";
import { formatDateTime } from "@/lib/utils/date-format";

const GROUP_LABELS: Record<PhoneGroup, string> = {
  staff: "Staff",
  starlink: "Starlink clients",
  students: "Students",
  donors: "Donors",
  other: "Other numbers",
};

const GROUP_HINTS: Partial<Record<PhoneGroup, string>> = {
  donors: "Donors who ticked the WhatsApp box. They only get one thank-you message.",
  other: "Numbers that were asked or answered, but no longer belong to a client, student or staff member.",
};

const neutral = "bg-black/5 text-brand-gray dark:bg-white/10 dark:text-white/60";
const ANSWERS: Record<PhoneEntry["answer"], { label: string; className: string }> = {
  on: { label: "Turned on", className: "bg-status-good/10 text-status-good" },
  once: { label: "Thank-you only", className: "bg-status-good/10 text-status-good" },
  off: { label: "Turned off", className: "bg-brand-red/10 text-brand-red" },
  invited: { label: "Invited, no answer yet", className: "bg-brand-blue/10 text-brand-blue" },
  not_asked: { label: "Not asked yet", className: neutral },
  unusable: { label: "Number missing or incomplete", className: "bg-brand-yellow/20 text-brand-dark dark:text-white" },
};

export default function PhoneDirectory({
  directory,
  selected,
}: {
  directory: Record<PhoneGroup, PhoneEntry[]>;
  selected: PhoneGroup;
}) {
  const entries = directory[selected];
  return (
    <section id="numbers" className="mt-8 scroll-mt-6">
      <h2 className="text-lg font-semibold text-brand-dark dark:text-white">Numbers</h2>
      <nav aria-label="Number categories" className="mt-3 flex flex-wrap gap-2">
        {PHONE_GROUPS.map((group) => (
          <Link
            key={group}
            href={`/admin/whatsapp?group=${group}#numbers`}
            aria-current={group === selected ? "page" : undefined}
            className={`rounded-full border px-4 py-2 text-sm font-semibold ${
              group === selected
                ? "border-brand-red bg-brand-red text-white"
                : "border-black/10 text-brand-dark dark:border-white/15 dark:text-white"
            }`}
          >
            {GROUP_LABELS[group]} ({directory[group].length})
          </Link>
        ))}
      </nav>
      {GROUP_HINTS[selected] && <p className="mt-3 text-sm text-brand-gray dark:text-white/60">{GROUP_HINTS[selected]}</p>}
      {entries.length === 0 ? (
        <p className="mt-3 text-sm text-brand-gray dark:text-white/60">No numbers here.</p>
      ) : (
        <div className="mt-3 max-h-[32rem] overflow-auto rounded-2xl border border-black/5 bg-white dark:border-white/10 dark:bg-brand-dark-2">
          <table className="w-full text-left text-sm">
            <thead className="bg-brand-dark-2/5 text-xs uppercase tracking-wide text-brand-gray dark:bg-white/5 dark:text-white/60">
              <tr>
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">WhatsApp number</th>
                <th className="px-5 py-3">SMS</th>
                <th className="px-5 py-3">Mobile money</th>
                <th className="px-5 py-3">Answer</th>
                <th className="px-5 py-3">Since</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e) => (
                <tr
                  key={`${e.phone}|${e.name}`}
                  className="border-t border-black/5 text-brand-gray dark:border-white/10 dark:text-white/60"
                >
                  <td className="px-5 py-3 font-medium text-brand-dark dark:text-white">{e.name || "—"}</td>
                  <td className="whitespace-nowrap px-5 py-3 tabular-nums">{e.phone || "—"}</td>
                  <td className="whitespace-nowrap px-5 py-3 tabular-nums">{e.sms || "—"}</td>
                  <td className="whitespace-nowrap px-5 py-3 tabular-nums">{e.momo || "—"}</td>
                  <td className="px-5 py-3">
                    <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${ANSWERS[e.answer].className}`}>
                      {ANSWERS[e.answer].label}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3">{e.since ? formatDateTime(e.since) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
