import { Headphones, SquarePlay } from "lucide-react";
import { youtubeEmbedUrl, type LessonMedia } from "@/lib/academy/lesson-media";
import { fileHref } from "@/lib/files/href";

/** Videos and audios of a lesson, test or question, in order. Nothing loads until it's played or, for videos, scrolled to. */
export default function LessonMediaList({
  media,
  className = "mt-6 max-w-3xl",
}: {
  media: LessonMedia[] | undefined;
  className?: string;
}) {
  if (!media?.length) return null;

  return (
    <ul className={`space-y-5 ${className}`}>
      {media.map((m) => {
        const Icon = m.kind === "video" ? SquarePlay : Headphones;
        return (
          <li key={m.id}>
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-brand-dark dark:text-white">
              <Icon size={16} className="shrink-0 text-brand-blue" aria-hidden="true" /> {m.title}
            </p>
            {m.kind === "video" ? (
              <iframe
                src={youtubeEmbedUrl(m.youtubeId)}
                title={m.title}
                loading="lazy"
                allow="encrypted-media; fullscreen; picture-in-picture"
                allowFullScreen
                // YouTube refuses to play without knowing which site is asking.
                referrerPolicy="strict-origin-when-cross-origin"
                className="aspect-video w-full rounded-2xl bg-black"
              />
            ) : (
              <audio
                src={fileHref(m.url)}
                aria-label={m.title}
                controls
                controlsList="nodownload"
                preload="none"
                className="w-full"
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}
