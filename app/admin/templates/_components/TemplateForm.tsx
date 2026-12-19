"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { Send, Loader2 } from "lucide-react";
import { updateTemplateAction, sendTemplateTestAction } from "@/lib/actions/templates";
import SubmitButton from "@/app/admin/_components/SubmitButton";
import { useToast } from "@/components/ui/toast";
import type { TemplateKey } from "@/lib/email/template-registry";
import type { LocalizedTemplateContent } from "@/lib/db/templates";
import { renderEmailLayout } from "@/lib/email/layout";
import { sampleEmail } from "@/lib/email/sample-vars";

import { HR_FROM } from "@/lib/applications/stage-email";

const FROM = "Cyber PolCo <noreply@cyberpolco.com>";
const INPUT =
  "w-full rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 dark:bg-white/5 dark:text-white";
const TEXTAREA =
  "w-full rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 font-mono text-xs dark:bg-white/5 dark:text-white";

export default function TemplateForm({
  templateKey,
  content,
  defaultTestTo,
}: {
  templateKey: TemplateKey;
  content: { fr: LocalizedTemplateContent; en: LocalizedTemplateContent };
  // The signed-in admin's address; editable before sending.
  defaultTestTo: string;
}) {
  const [draft, setDraft] = useState(content);
  const [previewLocale, setPreviewLocale] = useState<"fr" | "en">("fr");
  const [testTo, setTestTo] = useState(defaultTestTo);
  const [sending, startSending] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const { push } = useToast();

  const set = (locale: "fr" | "en", field: "subject" | "body", value: string) =>
    setDraft((d) => ({ ...d, [locale]: { ...d[locale], [field]: value } }));

  const preview = useMemo(() => {
    const { subject, body } = sampleEmail(templateKey, draft, previewLocale);
    // The admin site's CSP only allows its own images, so the preview loads
    // the signature/logo files from this site rather than www.cyberpolco.com.
    const html = renderEmailLayout({ body, subject, from: templateKey.startsWith("application_") ? HR_FROM : FROM }).replaceAll(
      "https://www.cyberpolco.com/email-signature/",
      "/email-signature/"
    );
    return { subject, html };
  }, [templateKey, draft, previewLocale]);

  function sendTest() {
    if (!formRef.current) return;
    const formData = new FormData(formRef.current);
    formData.set("testTo", testTo);
    formData.set("testLocale", previewLocale);
    startSending(async () => {
      const result = await sendTemplateTestAction(formData);
      push(result.ok ? `Test email sent to ${result.to}.` : result.message, {
        variant: result.ok ? "success" : "error",
      });
    });
  }

  return (
    <form ref={formRef} action={updateTemplateAction} className="space-y-6">
      <input type="hidden" name="key" value={templateKey} />

      <div className="grid gap-8 md:grid-cols-2">
        <fieldset className="space-y-4 rounded-2xl border border-black/5 dark:border-white/10 p-5">
          <legend className="px-1 text-sm font-semibold text-brand-blue">Français</legend>
          <Labeled label="Sujet">
            <input
              name="subject_fr"
              value={draft.fr.subject}
              onChange={(e) => set("fr", "subject", e.target.value)}
              onFocus={() => setPreviewLocale("fr")}
              required
              className={INPUT}
            />
          </Labeled>
          <Labeled label="Contenu (HTML)">
            <textarea
              name="body_fr"
              value={draft.fr.body}
              onChange={(e) => set("fr", "body", e.target.value)}
              onFocus={() => setPreviewLocale("fr")}
              required
              rows={12}
              className={TEXTAREA}
            />
          </Labeled>
        </fieldset>

        <fieldset className="space-y-4 rounded-2xl border border-black/5 dark:border-white/10 p-5">
          <legend className="px-1 text-sm font-semibold text-brand-blue">English</legend>
          <Labeled label="Subject">
            <input
              name="subject_en"
              value={draft.en.subject}
              onChange={(e) => set("en", "subject", e.target.value)}
              onFocus={() => setPreviewLocale("en")}
              required
              className={INPUT}
            />
          </Labeled>
          <Labeled label="Content (HTML)">
            <textarea
              name="body_en"
              value={draft.en.body}
              onChange={(e) => set("en", "body", e.target.value)}
              onFocus={() => setPreviewLocale("en")}
              required
              rows={12}
              className={TEXTAREA}
            />
          </Labeled>
        </fieldset>
      </div>

      <p className="text-xs text-brand-gray dark:text-white/60">
        Tip: <code className="font-mono">&lt;a class=&quot;button&quot; href=&quot;…&quot;&gt;Log in&lt;/a&gt;</code> shows a
        link as a button. Headings, paragraphs and lists are styled automatically.
      </p>

      <section className="rounded-2xl border border-black/5 dark:border-white/10 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-brand-blue">Preview</h2>
            <p className="text-xs text-brand-gray dark:text-white/60">
              With sample values, exactly as sent. Subject: <span className="font-medium">{preview.subject}</span>
            </p>
          </div>
          <div className="flex rounded-full bg-black/5 p-1 text-xs font-semibold dark:bg-white/10">
            {(["fr", "en"] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setPreviewLocale(l)}
                className={`rounded-full px-3 py-1 ${
                  previewLocale === l ? "bg-white text-brand-dark shadow-sm dark:bg-brand-dark dark:text-white" : "text-brand-gray dark:text-white/60"
                }`}
              >
                {l === "fr" ? "Français" : "English"}
              </button>
            ))}
          </div>
        </div>

        <iframe
          title="Email preview"
          srcDoc={preview.html}
          sandbox=""
          className="mt-4 h-[640px] w-full rounded-xl border border-black/10 bg-[#f1f2f7] dark:border-white/15"
        />

        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="min-w-64 flex-1 text-sm">
            <span className="mb-1 block font-medium text-brand-dark dark:text-white">Send a test to</span>
            <input type="email" value={testTo} onChange={(e) => setTestTo(e.target.value)} className={INPUT} />
          </label>
          <button
            type="button"
            onClick={sendTest}
            disabled={sending}
            className="flex min-h-11 items-center gap-2 rounded-full border border-black/10 px-5 text-sm font-semibold text-brand-dark hover:bg-black/5 disabled:opacity-60 dark:border-white/15 dark:text-white dark:hover:bg-white/10"
          >
            {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            Send me a test ({previewLocale.toUpperCase()})
          </button>
        </div>
        <p className="mt-1 text-xs text-brand-gray dark:text-white/60">
          Sends what&apos;s in the form now (even unsaved), with &quot;[TEST]&quot; in the subject.
        </p>
      </section>

      <SubmitButton>Save template</SubmitButton>
    </form>
  );
}

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">{label}</label>
      {children}
    </div>
  );
}
