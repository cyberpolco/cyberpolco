import Markdown, { type Components } from "react-markdown";
import type { TextAlign } from "@/lib/types/text-align";

// Article bodies are Markdown: headings, bold/italic, links, lists, quotes,
// images. Raw HTML in the text is ignored (react-markdown's default), and
// unsafe link targets like javascript: are stripped, so editors can't inject
// markup. Plain paragraphs from before formatting existed render as before.
const COMPONENTS: Components = {
  // The page already has the article title as its h1.
  h1: ({ children }) => <h2 className="mb-4 mt-10 text-2xl font-bold text-brand-dark">{children}</h2>,
  h2: ({ children }) => <h2 className="mb-4 mt-10 text-2xl font-bold text-brand-dark">{children}</h2>,
  h3: ({ children }) => <h3 className="mb-3 mt-8 text-xl font-semibold text-brand-dark">{children}</h3>,
  h4: ({ children }) => <h4 className="mb-3 mt-6 text-lg font-semibold text-brand-dark">{children}</h4>,
  p: ({ children }) => <p className="mb-5 leading-relaxed">{children}</p>,
  strong: ({ children }) => <strong className="font-semibold text-brand-dark">{children}</strong>,
  a: ({ href, children }) => {
    const external = Boolean(href && /^https?:\/\//.test(href) && !/^https:\/\/(www\.)?cyberpolco\.com(\/|$)/.test(href));
    return (
      <a
        href={href}
        className="font-medium text-brand-blue underline underline-offset-2 hover:text-brand-red"
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      >
        {children}
      </a>
    );
  },
  ul: ({ children }) => <ul className="mb-5 list-disc space-y-1.5 pl-6 text-left">{children}</ul>,
  ol: ({ children }) => <ol className="mb-5 list-decimal space-y-1.5 pl-6 text-left">{children}</ol>,
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="mb-5 border-l-4 border-brand-blue/40 pl-4 italic text-brand-dark/80">{children}</blockquote>
  ),
  hr: () => <hr className="my-8 border-black/10" />,
  img: ({ src, alt }) =>
    typeof src === "string" ? (
      // Plain <img>: inline images can come from anywhere and have no known size.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={alt ?? ""} loading="lazy" className="my-6 w-full rounded-2xl border border-black/5" />
    ) : null,
  code: ({ children }) => <code className="rounded bg-black/5 px-1.5 py-0.5 text-[0.9em]">{children}</code>,
};

export default function ArticleBody({ body, align = "left" }: { body: string[]; align?: TextAlign }) {
  return (
    <div className="text-lg text-brand-gray" style={{ textAlign: align }}>
      <Markdown components={COMPONENTS}>{body.join("\n\n")}</Markdown>
    </div>
  );
}
