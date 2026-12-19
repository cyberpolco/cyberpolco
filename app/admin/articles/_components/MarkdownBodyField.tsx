"use client";

import { useRef, useState } from "react";
import {
  AlignLeft, AlignCenter, AlignRight, AlignJustify, Heading2, Heading3, Bold, Italic, Link2, List,
  ListOrdered, Quote, ImagePlus, Loader2,
} from "lucide-react";
import type { TextAlign } from "@/lib/types/text-align";
import { uploadFileToBlob } from "@/lib/blob-client-upload";
import ArticleBody from "@/components/articles/ArticleBody";

const ALIGN_OPTIONS: { value: TextAlign; label: string; Icon: typeof AlignLeft }[] = [
  { value: "left", label: "Align left", Icon: AlignLeft },
  { value: "center", label: "Align center", Icon: AlignCenter },
  { value: "right", label: "Align right", Icon: AlignRight },
  { value: "justify", label: "Justify", Icon: AlignJustify },
];

type Format =
  | { kind: "wrap"; before: string; after: string; placeholder: string }
  | { kind: "line"; prefix: string; placeholder: string };

const FORMATS: { label: string; Icon: typeof Bold; format: Format }[] = [
  { label: "Heading", Icon: Heading2, format: { kind: "line", prefix: "## ", placeholder: "Heading" } },
  { label: "Subheading", Icon: Heading3, format: { kind: "line", prefix: "### ", placeholder: "Subheading" } },
  { label: "Bold", Icon: Bold, format: { kind: "wrap", before: "**", after: "**", placeholder: "bold text" } },
  { label: "Italic", Icon: Italic, format: { kind: "wrap", before: "*", after: "*", placeholder: "italic text" } },
  { label: "Link", Icon: Link2, format: { kind: "wrap", before: "[", after: "](https://)", placeholder: "link text" } },
  { label: "Bulleted list", Icon: List, format: { kind: "line", prefix: "- ", placeholder: "List item" } },
  { label: "Numbered list", Icon: ListOrdered, format: { kind: "line", prefix: "1. ", placeholder: "List item" } },
  { label: "Quote", Icon: Quote, format: { kind: "line", prefix: "> ", placeholder: "Quote" } },
];

const BUTTON =
  "rounded-md p-1.5 text-brand-gray hover:bg-black/5 disabled:opacity-50 dark:text-white/60 dark:hover:bg-white/10";

/**
 * Article body editor: Markdown in a plain textarea, with buttons that type
 * the syntax for you, image upload into the text, and a preview rendered by
 * the same component as the public article page.
 */
export default function MarkdownBodyField({
  name,
  alignName,
  defaultValue = "",
  defaultAlign = "left",
  rows = 12,
  required,
}: {
  name: string;
  alignName: string;
  defaultValue?: string;
  defaultAlign?: TextAlign;
  rows?: number;
  required?: boolean;
}) {
  const [align, setAlign] = useState<TextAlign>(defaultAlign);
  const [value, setValue] = useState(defaultValue);
  const [mode, setMode] = useState<"write" | "preview">("write");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Replaces the current selection and puts the cursor/selection back where
  // the editor expects it, so the next keystroke goes to the right place.
  function replaceSelection(build: (selected: string) => { text: string; selectFrom: number; selectTo: number }) {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const { text, selectFrom, selectTo } = build(value.slice(start, end));
    setValue(value.slice(0, start) + text + value.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + selectFrom, start + selectTo);
    });
  }

  function apply(format: Format) {
    const el = textareaRef.current;
    if (!el) return;
    if (format.kind === "wrap") {
      replaceSelection((selected) => {
        const inner = selected || format.placeholder;
        return {
          text: format.before + inner + format.after,
          selectFrom: format.before.length,
          selectTo: format.before.length + inner.length,
        };
      });
      return;
    }
    // Line formats go at the start of each selected line, on a block of their own.
    const needsBreakBefore = el.selectionStart > 0 && value[el.selectionStart - 1] !== "\n";
    replaceSelection((selected) => {
      const lines = (selected || format.placeholder).split("\n");
      const numbered = format.prefix === "1. ";
      const body = lines.map((l, i) => (numbered ? `${i + 1}. ` : format.prefix) + l).join("\n");
      const lead = needsBreakBefore ? "\n\n" : "";
      return {
        text: lead + body,
        selectFrom: lead.length + (selected ? 0 : format.prefix.length),
        selectTo: lead.length + body.length,
      };
    });
  }

  async function insertImage(file: File) {
    setUploading(true);
    setUploadError("");
    try {
      const { url } = await uploadFileToBlob("article-thumbnail", file);
      const alt = file.name.replace(/\.[^.]+$/, "").replace(/[[\]]/g, "");
      const el = textareaRef.current;
      const atLineStart = !el || el.selectionStart === 0 || value[el.selectionStart - 1] === "\n";
      replaceSelection(() => {
        const text = `${atLineStart ? "" : "\n\n"}![${alt}](${url})\n\n`;
        return { text, selectFrom: text.length, selectTo: text.length };
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-0.5 rounded-lg border border-black/10 dark:border-white/15 p-1">
          {FORMATS.map(({ label, Icon, format }) => (
            <button
              key={label}
              type="button"
              title={label}
              aria-label={label}
              disabled={mode === "preview"}
              onClick={() => apply(format)}
              className={BUTTON}
            >
              <Icon size={14} />
            </button>
          ))}
          <button
            type="button"
            title="Insert image"
            aria-label="Insert image"
            disabled={mode === "preview" || uploading}
            onClick={() => fileRef.current?.click()}
            className={BUTTON}
          >
            {uploading ? <Loader2 size={14} className="animate-spin" /> : <ImagePlus size={14} />}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) insertImage(file);
            }}
          />
        </div>

        <div className="flex items-center gap-0.5 rounded-lg border border-black/10 dark:border-white/15 p-1">
          {ALIGN_OPTIONS.map(({ value: v, label, Icon }) => (
            <button
              key={v}
              type="button"
              onClick={() => setAlign(v)}
              title={label}
              aria-label={label}
              aria-pressed={align === v}
              className={`rounded-md p-1.5 ${
                align === v
                  ? "bg-brand-blue text-white"
                  : "text-brand-gray hover:bg-black/5 dark:text-white/60 dark:hover:bg-white/10"
              }`}
            >
              <Icon size={14} />
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-0.5 rounded-lg border border-black/10 dark:border-white/15 p-1 text-xs font-semibold">
          {(["write", "preview"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              aria-pressed={mode === m}
              className={`rounded-md px-2.5 py-1 ${
                mode === m ? "bg-brand-blue text-white" : "text-brand-gray hover:bg-black/5 dark:text-white/60 dark:hover:bg-white/10"
              }`}
            >
              {m === "write" ? "Write" : "Preview"}
            </button>
          ))}
        </div>
      </div>

      <input type="hidden" name={alignName} value={align} />
      <textarea
        ref={textareaRef}
        name={name}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        rows={rows}
        required={required}
        style={{ textAlign: align }}
        className={`w-full rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 font-mono text-sm dark:bg-white/5 dark:text-white ${
          mode === "preview" ? "hidden" : ""
        }`}
      />
      {mode === "preview" && (
        // Light card even in dark mode: this is how visitors see it.
        <div className="max-h-[32rem] overflow-y-auto rounded-lg border border-black/10 bg-white px-5 py-4 dark:border-white/15">
          {value.trim() ? (
            <ArticleBody body={[value]} align={align} />
          ) : (
            <p className="text-sm text-brand-gray">Nothing to preview yet.</p>
          )}
        </div>
      )}
      {uploadError && <p className="mt-1 text-sm text-brand-red">{uploadError}</p>}
    </div>
  );
}
