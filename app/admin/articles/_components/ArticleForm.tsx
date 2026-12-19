"use client";

import { useRef, useState, useTransition } from "react";
import Image from "next/image";
import { Send, Loader2 } from "lucide-react";
import { upsertArticleAction, sendArticleTestAction } from "@/lib/actions/articles";
import { useToast } from "@/components/ui/toast";
import SubmitButton from "@/app/admin/_components/SubmitButton";
import BlobFileField from "@/app/admin/_components/BlobFileField";
import type { Article } from "@/lib/content/articles";
import AlignedTextarea from "@/app/admin/_components/AlignedTextarea";
import MarkdownBodyField from "./MarkdownBodyField";

function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export default function ArticleForm({
  article,
  subscriberCount,
  canSendToSubscribers,
  defaultTestTo,
}: {
  article?: Article;
  // Confirmed subscribers right now.
  subscriberCount: number;
  // False when the save goes to approval instead (content editor editing
  // an existing article) — the email is then never sent from this form.
  canSendToSubscribers: boolean;
  // Prefills "Send me a test" with the signed-in staff member's address.
  defaultTestTo: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [testTo, setTestTo] = useState(defaultTestTo);
  const [testLocale, setTestLocale] = useState<"fr" | "en">("fr");
  const [sending, startSending] = useTransition();
  const { push } = useToast();

  function sendTest() {
    if (!formRef.current) return;
    const formData = new FormData(formRef.current);
    formData.set("testTo", testTo);
    formData.set("testLocale", testLocale);
    startSending(async () => {
      const result = await sendArticleTestAction(formData);
      push(result.ok ? `Test email sent to ${result.to}.` : result.message, {
        variant: result.ok ? "success" : "error",
      });
    });
  }

  const [image, setImage] = useState(article?.image || "");
  const [slug, setSlug] = useState(article?.slug || "");
  // Existing articles keep their slug fixed to the title unless the admin
  // deliberately edits it — auto-regenerating it from title changes would
  // silently change a published article's URL. New articles start
  // unmodified, so the slug tracks the English title until the admin types
  // into the slug field directly.
  const [slugTouched, setSlugTouched] = useState(Boolean(article?.slug));

  return (
    <form ref={formRef} action={upsertArticleAction} className="space-y-8">
      <input type="hidden" name="originalSlug" value={article?.slug || ""} />

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">Publish date</label>
          <input
            type="date"
            name="date"
            defaultValue={article?.date}
            required
            className="w-full rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 dark:bg-white/5 dark:text-white"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">Slug</label>
          <input
            name="slug"
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(slugify(e.target.value));
            }}
            required
            className="w-full rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 dark:bg-white/5 dark:text-white"
          />
          <p className="mt-1 text-xs text-brand-gray dark:text-white/60">
            Auto-filled from the English title — edit to override. Used in the article&apos;s URL.
          </p>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">Thumbnail image</label>
        {image && (
          <div className="relative mb-3 h-32 w-56 overflow-hidden rounded-xl border border-black/5 dark:border-white/10">
            <Image src={image} alt="" fill sizes="224px" className="object-cover" />
          </div>
        )}
        <BlobFileField
          kind="article-thumbnail"
          name="image"
          accept="image/jpeg,image/png,image/webp"
          value={image}
          onChange={setImage}
          className="w-full rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 text-sm dark:bg-white/5 dark:text-white"
        />
        <p className="mt-1 text-xs text-brand-gray dark:text-white/60">
          Also used as the link preview image when this article is shared. {image ? "Leave blank to keep the current image." : "Leave blank to use the placeholder."}
        </p>
      </div>

      <div className="grid gap-8 md:grid-cols-2">
        <fieldset className="space-y-4 rounded-2xl border border-black/5 dark:border-white/10 p-5">
          <legend className="px-1 text-sm font-semibold text-brand-blue">Français</legend>
          <div>
            <label className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">Titre</label>
            <input
              name="title_fr"
              defaultValue={article?.fr.title}
              required
              className="w-full rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 dark:bg-white/5 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">Extrait</label>
            <AlignedTextarea
              name="excerpt_fr"
              alignName="excerptAlign_fr"
              defaultValue={article?.fr.excerpt}
              defaultAlign={article?.fr.excerptAlign}
              rows={2}
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">
              Corps
            </label>
            <MarkdownBodyField
              name="body_fr"
              alignName="bodyAlign_fr"
              defaultValue={article?.fr.body.join("\n\n")}
              defaultAlign={article?.fr.bodyAlign}
              rows={14}
              required
            />
          </div>
        </fieldset>

        <fieldset className="space-y-4 rounded-2xl border border-black/5 dark:border-white/10 p-5">
          <legend className="px-1 text-sm font-semibold text-brand-blue">English</legend>
          <div>
            <label className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">Title</label>
            <input
              name="title_en"
              defaultValue={article?.en.title}
              onChange={(e) => {
                if (!slugTouched) setSlug(slugify(e.target.value));
              }}
              required
              className="w-full rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 dark:bg-white/5 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">Excerpt</label>
            <AlignedTextarea
              name="excerpt_en"
              alignName="excerptAlign_en"
              defaultValue={article?.en.excerpt}
              defaultAlign={article?.en.excerptAlign}
              rows={2}
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-brand-dark dark:text-white">
              Body
            </label>
            <MarkdownBodyField
              name="body_en"
              alignName="bodyAlign_en"
              defaultValue={article?.en.body.join("\n\n")}
              defaultAlign={article?.en.bodyAlign}
              rows={14}
              required
            />
          </div>
        </fieldset>
      </div>

      <div className="rounded-2xl border border-black/5 dark:border-white/10 p-5">
        {article?.notifiedAt ? (
          <p className="text-sm text-brand-gray dark:text-white/60">
            ✉️ Already emailed to {article.notifiedCount ?? 0} subscriber{article.notifiedCount === 1 ? "" : "s"} on{" "}
            {article.notifiedAt.slice(0, 10)}. Each article is only sent once.
          </p>
        ) : canSendToSubscribers ? (
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              name="notifySubscribers"
              defaultChecked={article?.notifySubscribers ?? false}
              className="mt-0.5 h-4 w-4 accent-brand-blue"
            />
            <span>
              <span className="font-medium text-brand-dark dark:text-white">
                Send to subscribers ({subscriberCount} confirmed)
              </span>
              <span className="mt-0.5 block text-brand-gray dark:text-white/60">
                Emails this article to everyone on the list, each in their own language. If the publish date is in
                the future, it goes out that morning instead. Sent only once.
              </span>
            </span>
          </label>
        ) : (
          <p className="text-sm text-brand-gray dark:text-white/60">
            Your edits go to a super admin for approval, so this article can&apos;t be sent to subscribers from here.
          </p>
        )}

        <div className="mt-4 border-t border-black/5 pt-4 dark:border-white/10">
          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-64 flex-1 text-sm">
              <span className="mb-1 block font-medium text-brand-dark dark:text-white">Send a test to</span>
              <input
                type="email"
                value={testTo}
                onChange={(e) => setTestTo(e.target.value)}
                className="w-full rounded-lg border border-black/10 dark:border-white/15 px-4 py-2.5 dark:bg-white/5 dark:text-white"
              />
            </label>
            <div className="flex items-center gap-0.5 rounded-lg border border-black/10 p-1 text-xs font-semibold dark:border-white/15">
              {(["fr", "en"] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setTestLocale(l)}
                  aria-pressed={testLocale === l}
                  className={`rounded-md px-2.5 py-1.5 ${
                    testLocale === l
                      ? "bg-brand-blue text-white"
                      : "text-brand-gray hover:bg-black/5 dark:text-white/60 dark:hover:bg-white/10"
                  }`}
                >
                  {l === "fr" ? "Français" : "English"}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={sendTest}
              disabled={sending}
              className="flex min-h-11 items-center gap-2 rounded-full border border-black/10 px-5 text-sm font-semibold text-brand-dark hover:bg-black/5 disabled:opacity-60 dark:border-white/15 dark:text-white dark:hover:bg-white/10"
            >
              {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
              Send me a test
            </button>
          </div>
          <p className="mt-1 text-xs text-brand-gray dark:text-white/60">
            Sends the subscriber email for what&apos;s in the form now (even unsaved), only to this address, with
            &quot;[TEST]&quot; in the subject.
          </p>
        </div>
      </div>

      <SubmitButton>Save article</SubmitButton>
    </form>
  );
}
