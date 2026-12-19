import { Fragment } from "react";
import { Link } from "@/i18n/navigation";
import type { LegalDocumentContent } from "@/lib/content/legal";

// Turns e-mail addresses and in-site paths like "(/refunds)" in legal copy
// into links, so the content file can stay plain text.
const TOKEN = /([\w.+-]+@[\w-]+\.[\w.]+\w)|\((\/[a-z-]+)\)/g;

function RichText({ text }: { text: string }) {
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(TOKEN)) {
    const index = match.index ?? 0;
    parts.push(text.slice(last, index));
    if (match[1]) {
      parts.push(
        <a key={index} href={`mailto:${match[1]}`} className="font-medium text-brand-blue underline">
          {match[1]}
        </a>
      );
    } else {
      parts.push(
        <Fragment key={index}>
          (
          <Link href={match[2]} className="font-medium text-brand-blue underline">
            {match[2].slice(1)}
          </Link>
          )
        </Fragment>
      );
    }
    last = index + match[0].length;
  }
  parts.push(text.slice(last));
  return <>{parts}</>;
}

function anchor(heading: string) {
  return (
    "s-" +
    heading
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
  );
}

export default function LegalDocument({
  content,
  lastUpdatedLabel,
  contentsLabel,
}: {
  content: LegalDocumentContent;
  lastUpdatedLabel: string;
  contentsLabel: string;
}) {
  return (
    <div className="mx-auto max-w-3xl px-5 py-20 lg:px-8">
      <h1 className="text-4xl font-bold text-brand-dark">{content.title}</h1>
      <p className="mt-2 text-sm text-brand-gray">
        {lastUpdatedLabel}: {content.lastUpdated}
      </p>
      {content.intro && <p className="mt-6 text-brand-gray">{content.intro}</p>}

      {content.sections.length > 4 && (
        <nav aria-label={contentsLabel} className="mt-8 rounded-2xl border border-black/5 p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-gray">{contentsLabel}</p>
          <ol className="mt-3 grid gap-1.5 text-sm sm:grid-cols-2">
            {content.sections.map((s) => (
              <li key={s.heading}>
                <a href={`#${anchor(s.heading)}`} className="text-brand-blue hover:underline">
                  {s.heading}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      )}

      <div className="mt-10 space-y-8">
        {content.sections.map((s) => (
          <section key={s.heading} id={anchor(s.heading)} className="scroll-mt-24">
            <h2 className="text-lg font-semibold text-brand-dark">{s.heading}</h2>
            {s.items && (
              <ul className="mt-3 list-disc space-y-2 pl-5 text-brand-gray marker:text-brand-blue">
                {s.items.map((item) => (
                  <li key={item}>
                    <RichText text={item} />
                  </li>
                ))}
              </ul>
            )}
            {s.body && (
              <p className="mt-3 text-brand-gray">
                <RichText text={s.body} />
              </p>
            )}
          </section>
        ))}
      </div>

      {content.regulatoryNote && (
        <div className="mt-10 rounded-2xl bg-brand-dark-2/5 p-6 text-sm text-brand-gray">{content.regulatoryNote}</div>
      )}
    </div>
  );
}
