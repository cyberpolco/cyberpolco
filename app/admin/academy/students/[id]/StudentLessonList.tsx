import { CircleCheckBig, Circle, FileText } from "lucide-react";
import { fileHref } from "@/lib/files/href";

type LessonInfo = { id: string; title: string; materialUrl: string | null; materialFileName: string | null };
type ModuleInfo = { id: string; title: string; lessons: LessonInfo[] };

/** Read-only: lessons are ticked off by the student. */
export default function StudentLessonList({
  modules,
  completedLessonIds,
}: {
  modules: ModuleInfo[];
  completedLessonIds: string[];
}) {
  const completed = new Set(completedLessonIds);
  const hasLessons = modules.some((m) => m.lessons.length > 0);

  return (
    <div className="mt-6 space-y-4">
      {modules.map((m) => (
        <div key={m.id}>
          <p className="text-sm font-semibold text-brand-dark dark:text-white">{m.title}</p>
          <div className="mt-2 space-y-2">
            {m.lessons.map((l) => (
              <div key={l.id} className="flex items-center gap-2 text-sm text-brand-gray dark:text-white/60">
                {completed.has(l.id) ? (
                  <CircleCheckBig size={16} className="text-brand-blue" />
                ) : (
                  <Circle size={16} className="text-black/20 dark:text-white/20" />
                )}
                <span className="flex-1">{l.title}</span>
                {l.materialUrl && (
                  <a
                    href={fileHref(l.materialUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-brand-blue hover:underline"
                  >
                    <FileText size={12} /> {l.materialFileName ?? "Material"}
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
      {!hasLessons && <p className="text-sm text-brand-gray dark:text-white/60">This course has no lessons yet.</p>}
    </div>
  );
}
