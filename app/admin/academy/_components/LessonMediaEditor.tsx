"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Headphones, SquarePlay, Trash2 } from "lucide-react";
import BlobFileField from "@/app/admin/_components/BlobFileField";
import { parseYoutubeId, youtubeLink, type LessonMedia } from "@/lib/academy/lesson-media";

type Item = {
  id: string;
  kind: LessonMedia["kind"];
  title: string;
  link: string;
  url: string;
  fileName: string;
  uploading: boolean;
};

const INPUT_CLASS =
  "w-full rounded-lg border border-black/10 px-3 py-2 text-sm dark:border-white/15 dark:bg-white/5 dark:text-white";
const ICON_BUTTON_CLASS = "p-1 text-brand-gray disabled:opacity-30 dark:text-white/60";

function toItem(m: LessonMedia): Item {
  const blank = { link: "", url: "", fileName: "", uploading: false };
  return m.kind === "video"
    ? { ...blank, id: m.id, kind: m.kind, title: m.title, link: youtubeLink(m.youtubeId) }
    : { ...blank, id: m.id, kind: m.kind, title: m.title, url: m.url, fileName: m.fileName };
}

/** Videos and audios of a lesson, test or question in the course form. parseLessonMedia reads its fields. */
export default function LessonMediaEditor({
  namePrefix,
  media,
  hint,
}: {
  namePrefix: string;
  media?: LessonMedia[];
  hint?: string;
}) {
  const [items, setItems] = useState<Item[]>(() => (media ?? []).map(toItem));

  function add(kind: Item["kind"]) {
    setItems((all) => [
      ...all,
      { id: crypto.randomUUID(), kind, title: "", link: "", url: "", fileName: "", uploading: false },
    ]);
  }

  function update(id: string, change: Partial<Item>) {
    setItems((all) => all.map((item) => (item.id === id ? { ...item, ...change } : item)));
  }

  function move(index: number, by: -1 | 1) {
    setItems((all) => {
      const next = [...all];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });
  }

  return (
    <div className="mt-2 rounded-lg border border-black/10 p-2.5 dark:border-white/15">
      <input type="hidden" name={`${namePrefix}_mediaCount`} value={items.length} />
      <p className="text-xs font-bold uppercase tracking-wide text-brand-blue">Videos and audios</p>
      {hint && <p className="mt-0.5 text-xs text-brand-gray dark:text-white/60">{hint}</p>}

      {items.map((item, k) => {
        const name = (field: string) => `${namePrefix}_media_${k}_${field}`;
        const isVideo = item.kind === "video";
        const badLink = item.link.trim() !== "" && !parseYoutubeId(item.link);
        // Stops the form from being saved, with the browser's own message.
        const audioProblem = item.uploading
          ? "Wait for the audio to finish uploading."
          : item.url
            ? ""
            : "Choose an audio file first.";
        return (
          <div key={item.id} className="mt-2 rounded-lg bg-black/5 p-2.5 dark:bg-white/5">
            <input type="hidden" name={name("id")} value={item.id} />
            <input type="hidden" name={name("kind")} value={item.kind} />
            <div className="flex items-center gap-1.5">
              {isVideo ? (
                <SquarePlay size={16} className="shrink-0 text-brand-blue" />
              ) : (
                <Headphones size={16} className="shrink-0 text-brand-blue" />
              )}
              <input
                name={name("title")}
                value={item.title}
                onChange={(e) => update(item.id, { title: e.target.value })}
                ref={(el) => el?.setCustomValidity(isVideo ? "" : audioProblem)}
                placeholder={isVideo ? "Video title" : "Audio title"}
                aria-label={isVideo ? "Video title" : "Audio title"}
                required
                className={INPUT_CLASS}
              />
              <button
                type="button"
                onClick={() => move(k, -1)}
                disabled={k === 0}
                aria-label="Move up"
                className={ICON_BUTTON_CLASS}
              >
                <ArrowUp size={14} />
              </button>
              <button
                type="button"
                onClick={() => move(k, 1)}
                disabled={k === items.length - 1}
                aria-label="Move down"
                className={ICON_BUTTON_CLASS}
              >
                <ArrowDown size={14} />
              </button>
              <button
                type="button"
                onClick={() => setItems((all) => all.filter((x) => x.id !== item.id))}
                aria-label={isVideo ? "Remove video" : "Remove audio"}
                className="p-1 text-brand-red"
              >
                <Trash2 size={14} />
              </button>
            </div>

            {isVideo ? (
              <>
                <input
                  name={name("link")}
                  value={item.link}
                  onChange={(e) => update(item.id, { link: e.target.value })}
                  ref={(el) => el?.setCustomValidity(badLink ? "Paste a link to a YouTube video." : "")}
                  placeholder="YouTube link (listed or unlisted, not private)"
                  aria-label="YouTube link"
                  required
                  className={`mt-2 ${INPUT_CLASS}`}
                />
                {badLink && <p className="mt-1 text-xs text-brand-red">This isn&apos;t a link to a YouTube video.</p>}
              </>
            ) : (
              <div className="mt-2">
                <input type="hidden" name={name("fileName")} value={item.fileName} />
                {item.fileName && (
                  <p className="mb-1 text-xs text-brand-gray dark:text-white/60">Current: {item.fileName}</p>
                )}
                <BlobFileField
                  kind="lesson-audio"
                  name={name("url")}
                  accept=".mp3,.m4a,audio/mpeg,audio/mp4,audio/x-m4a"
                  value={item.url}
                  onChange={(url) => update(item.id, { url })}
                  onFileNameChange={(fileName) => update(item.id, { fileName })}
                  onUploadingChange={(uploading) => update(item.id, { uploading })}
                  className="w-full text-xs text-brand-gray dark:text-white/60"
                />
                <p className="mt-1 text-xs text-brand-gray dark:text-white/60">MP3 or M4A, 50 MB at most.</p>
              </div>
            )}
          </div>
        );
      })}

      <div className="mt-2 flex flex-wrap gap-4 text-xs font-medium text-brand-blue">
        <button type="button" onClick={() => add("video")} className="inline-flex items-center gap-1">
          <SquarePlay size={14} /> Add video
        </button>
        <button type="button" onClick={() => add("audio")} className="inline-flex items-center gap-1">
          <Headphones size={14} /> Add audio
        </button>
      </div>
    </div>
  );
}
