import type { GivenAnswers } from "@/lib/academy/timed-test";
import type { Quiz } from "@/lib/db/academy";
import LessonMediaList from "./LessonMediaList";
import { getPortalI18n } from "@/lib/i18n/portal";

/**
 * A test's questions as the learner sees them. `readOnly` is for staff looking
 * at the test: same questions, but nothing can be chosen or typed. Must stay a
 * server component: `quiz` holds the right answers.
 */
export default async function QuizQuestions({
  quiz,
  readOnly = false,
  saved = {},
}: {
  quiz: Quiz;
  readOnly?: boolean;
  // Answers of a timed test saved before the page was reloaded.
  saved?: GivenAnswers;
}) {
  const { t } = await getPortalI18n();
  const optionClass = `flex min-h-12 items-center gap-3 rounded-xl border border-black/10 px-4 py-3 text-sm text-brand-dark transition-colors has-[:checked]:border-brand-blue has-[:checked]:bg-brand-blue/5 has-[:checked]:font-medium dark:border-white/15 dark:text-white dark:has-[:checked]:bg-brand-blue/15 ${
    readOnly ? "" : "cursor-pointer hover:border-brand-blue/50"
  }`;

  return (
    <>
      <LessonMediaList media={quiz.media} className="" />
      {quiz.questions.map((q, i) => (
        <fieldset
          key={q.id}
          disabled={readOnly}
          className="rounded-2xl border border-black/5 bg-white p-4 dark:border-white/10 dark:bg-brand-dark-2 sm:p-5"
        >
          <legend className="sr-only">{t.quiz.questionOf(i + 1, quiz.questions.length)}</legend>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-blue">
            {t.quiz.questionOf(i + 1, quiz.questions.length)}
          </p>
          <p className="mt-1 font-medium leading-snug text-brand-dark dark:text-white">{q.text}</p>
          <LessonMediaList media={q.media} className="mt-3" />

          {q.type === "multiple_choice" && (
            <div className="mt-3 space-y-2">
              {q.options.map((opt, oi) => (
                <label key={oi} className={optionClass}>
                  <input type="radio" name={`question_${q.id}`} value={oi} defaultChecked={saved[q.id]?.includes(String(oi))} required className="h-5 w-5 shrink-0 accent-brand-blue" />
                  {opt}
                </label>
              ))}
            </div>
          )}

          {q.type === "multiple_select" && (
            <div className="mt-3 space-y-2">
              <p className="text-xs text-brand-gray dark:text-white/60">{t.quiz.selectAll}</p>
              {q.options.map((opt, oi) => (
                <label key={oi} className={optionClass}>
                  <input type="checkbox" name={`question_${q.id}`} value={oi} defaultChecked={saved[q.id]?.includes(String(oi))} className="h-5 w-5 shrink-0 accent-brand-blue" />
                  {opt}
                </label>
              ))}
            </div>
          )}

          {q.type === "free_text" && (
            <div className="mt-3 space-y-1">
              <textarea
                name={`question_${q.id}`}
                defaultValue={saved[q.id]?.[0]}
                required
                rows={6}
                placeholder={readOnly ? undefined : t.quiz.typeAnswer}
                className="w-full rounded-xl border border-black/10 px-4 py-3 text-base focus:border-brand-blue focus:outline-none dark:border-white/15 dark:bg-white/5 dark:text-white sm:text-sm"
              />
              <p className="text-xs text-brand-gray dark:text-white/60">
                {t.quiz.aiNote}
              </p>
            </div>
          )}
        </fieldset>
      ))}
      {quiz.questions.length === 0 && (
        <p className="text-sm text-brand-gray dark:text-white/60">{t.quiz.noQuestions}</p>
      )}
    </>
  );
}
