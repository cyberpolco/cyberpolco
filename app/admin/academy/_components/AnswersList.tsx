// Read-only learner-profile answers, already filtered for the viewer by
// describeAnswers (lib/academy/registration-questions.ts).
export default function AnswersList({ answers }: { answers: { id: string; label: string; value: string }[] }) {
  return (
    <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
      {answers.map((a) => (
        <div key={a.id} className="min-w-0">
          <dt className="text-xs text-brand-gray dark:text-white/60">{a.label}</dt>
          <dd className="break-words font-medium text-brand-dark dark:text-white">{a.value}</dd>
        </div>
      ))}
    </dl>
  );
}
