import { Check } from "lucide-react";
import { JOB_SECTIONS, JOB_SECTION_TITLES, jobTextBlocks, type JobSections } from "@/lib/jobs/sections";
import { JOB_SECTION_ICONS } from "./job-section-icons";

/** A job offer's sections along a line of icons. Empty ones are left out. */
export default function JobSectionList({ sections, locale }: { sections: JobSections; locale: "fr" | "en" }) {
  return (
    <div>
      {JOB_SECTIONS.filter((key) => sections[key]?.trim()).map((key) => {
        const Icon = JOB_SECTION_ICONS[key];
        // What the candidate gets is the one section that stands out.
        const highlight = key === "benefits";
        return (
          <section key={key} className="group relative flex gap-4 pb-10 last:pb-0 sm:gap-6">
            <span
              aria-hidden="true"
              className="absolute bottom-0 left-6 top-12 w-px bg-brand-blue/20 group-last:hidden sm:left-7 sm:top-14"
            />
            <span
              className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl sm:h-14 sm:w-14 ${
                highlight ? "bg-brand-red text-white" : "bg-brand-blue/10 text-brand-blue"
              }`}
            >
              <Icon size={24} aria-hidden="true" />
            </span>
            <div className={`min-w-0 flex-1 ${highlight ? "rounded-2xl bg-brand-red/5 p-5 sm:p-6" : "pt-2 sm:pt-3"}`}>
              <h2 className="text-xl font-bold text-brand-dark sm:text-2xl">{JOB_SECTION_TITLES[locale][key]}</h2>
              <JobText text={sections[key]!} large={highlight} />
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function JobText({ text, large = false }: { text: string; large?: boolean }) {
  return (
    <div className={`mt-3 space-y-3 leading-relaxed ${large ? "text-lg text-brand-dark" : "text-brand-gray"}`}>
      {jobTextBlocks(text).map((block, i) => {
        if (block.type === "text") return <p key={i}>{block.text}</p>;
        if (block.type === "bullets") {
          return (
            <ul key={i} className="space-y-2.5">
              {block.items.map((item, n) => (
                <li key={n} className="flex gap-3">
                  <Check size={18} strokeWidth={2.5} className="mt-1 shrink-0 text-brand-blue" aria-hidden="true" />
                  <span className="min-w-0">{item}</span>
                </li>
              ))}
            </ul>
          );
        }
        return (
          <ol key={i} className="space-y-3">
            {block.items.map((item, n) => (
              <li key={n} className="flex gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-dark text-sm font-bold text-white">
                  {n + 1}
                </span>
                <span className="min-w-0 pt-0.5">{item}</span>
              </li>
            ))}
          </ol>
        );
      })}
    </div>
  );
}
