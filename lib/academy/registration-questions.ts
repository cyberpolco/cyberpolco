import { PHONE_REGEX } from "@/lib/validation/phone";

// The learner-profile questions. They're asked only for courses whose
// "collectsLearnerProfile" switch is on (e.g. the English class): on the
// public registration form, or when an existing learner adds such a course.
// Adding one here is all it takes: the forms render it, the actions validate
// it, and the answer is stored under its id (jsonb — no migration needed).
// Ids and option values must stay stable once used, since stored answers
// are keyed by them.
type Text = { fr: string; en: string };

// Who besides a super_admin (who sees everything) may see an answer.
export type AnswerAudience = "super_admin" | "teacher" | "learner";

type QuestionBase = {
  id: string;
  required: boolean;
  label: Text;
  // Only asked (and only then required) when another answer is one of these.
  showIf?: { id: string; in: string[] };
  visibleTo?: Exclude<AnswerAudience, "super_admin">[];
};
type Option = { value: string; label: Text };

export type RegistrationQuestion =
  // "checkbox" is a single tick box, stored as "yes".
  | (QuestionBase & { type: "text" | "textarea" | "tel" | "checkbox" })
  // "multiselect" answers are stored as comma-joined option values.
  | (QuestionBase & { type: "select" | "multiselect"; options: Option[] });

const IF_MINOR = { id: "ageGroup", in: ["under_13", "13_17"] };

export const LEARNER_PROFILE_QUESTIONS: RegistrationQuestion[] = [
  {
    id: "englishLevel",
    type: "select",
    required: true,
    visibleTo: ["teacher", "learner"],
    label: { fr: "Niveau d'anglais actuel", en: "Current English level" },
    options: [
      { value: "none", label: { fr: "Aucun", en: "None" } },
      { value: "beginner", label: { fr: "Débutant", en: "Beginner" } },
      { value: "intermediate", label: { fr: "Intermédiaire", en: "Intermediate" } },
      { value: "advanced", label: { fr: "Avancé", en: "Advanced" } },
    ],
  },
  {
    id: "goal",
    type: "select",
    required: true,
    visibleTo: ["teacher", "learner"],
    label: { fr: "Objectif principal", en: "Main goal" },
    options: [
      { value: "work", label: { fr: "Travail", en: "Work" } },
      { value: "studies", label: { fr: "Études", en: "Studies" } },
      { value: "travel", label: { fr: "Voyage", en: "Travel" } },
      { value: "exam", label: { fr: "Examen (IELTS, TOEFL…)", en: "Exam (IELTS, TOEFL…)" } },
      { value: "conversation", label: { fr: "Conversation", en: "Conversation" } },
    ],
  },
  {
    id: "languages",
    type: "multiselect",
    required: true,
    visibleTo: ["teacher", "learner"],
    label: { fr: "Langues parlées", en: "Languages you speak" },
    options: [
      { value: "french", label: { fr: "Français", en: "French" } },
      { value: "lingala", label: { fr: "Lingala", en: "Lingala" } },
      { value: "swahili", label: { fr: "Swahili", en: "Swahili" } },
      { value: "tshiluba", label: { fr: "Tshiluba", en: "Tshiluba" } },
      { value: "kikongo", label: { fr: "Kikongo", en: "Kikongo" } },
      { value: "english", label: { fr: "Anglais", en: "English" } },
      { value: "other", label: { fr: "Autre", en: "Other" } },
    ],
  },
  {
    id: "preferredTime",
    type: "select",
    required: true,
    visibleTo: ["teacher", "learner"],
    label: { fr: "Horaire préféré", en: "Preferred class time" },
    options: [
      { value: "morning", label: { fr: "Matin", en: "Morning" } },
      { value: "afternoon", label: { fr: "Après-midi", en: "Afternoon" } },
      { value: "evening", label: { fr: "Soir", en: "Evening" } },
      { value: "weekend", label: { fr: "Week-end", en: "Weekend" } },
    ],
  },
  {
    id: "ageGroup",
    type: "select",
    required: true,
    visibleTo: ["teacher", "learner"],
    label: { fr: "Tranche d'âge", en: "Age group" },
    options: [
      { value: "under_13", label: { fr: "Moins de 13 ans", en: "Under 13" } },
      { value: "13_17", label: { fr: "13 à 17 ans", en: "13–17" } },
      { value: "18_25", label: { fr: "18 à 25 ans", en: "18–25" } },
      { value: "26_40", label: { fr: "26 à 40 ans", en: "26–40" } },
      { value: "41_plus", label: { fr: "41 ans et plus", en: "41 and over" } },
    ],
  },
  {
    id: "guardianName",
    type: "text",
    required: true,
    showIf: IF_MINOR,
    visibleTo: ["learner"],
    label: { fr: "Nom du parent ou tuteur", en: "Parent or guardian's name" },
  },
  {
    id: "guardianPhone",
    type: "tel",
    required: true,
    showIf: IF_MINOR,
    visibleTo: ["learner"],
    label: { fr: "Téléphone du parent ou tuteur", en: "Parent or guardian's phone" },
  },
  {
    id: "guardianConsent",
    type: "checkbox",
    required: true,
    showIf: IF_MINOR,
    label: {
      fr: "Je suis le parent ou tuteur de cet apprenant et j'accepte son inscription ainsi que l'utilisation de ces informations pour ses cours.",
      en: "I am this learner's parent or guardian, and I agree to their registration and to this information being used for their classes.",
    },
  },
  {
    id: "occupation",
    type: "select",
    required: false,
    visibleTo: ["learner"],
    label: { fr: "Occupation", en: "Occupation" },
    options: [
      { value: "student", label: { fr: "Élève ou étudiant(e)", en: "Student" } },
      { value: "employed", label: { fr: "Salarié(e)", en: "Employed" } },
      { value: "self_employed", label: { fr: "Indépendant(e) ou entrepreneur(e)", en: "Self-employed or business owner" } },
      { value: "job_seeker", label: { fr: "En recherche d'emploi", en: "Looking for work" } },
      { value: "other", label: { fr: "Autre", en: "Other" } },
    ],
  },
  {
    id: "city",
    type: "text",
    required: false,
    visibleTo: ["learner"],
    label: { fr: "Ville", en: "City" },
  },
  {
    id: "heardFrom",
    type: "select",
    required: false,
    label: { fr: "Comment avez-vous entendu parler de nous ?", en: "How did you hear about us?" },
    options: [
      { value: "friend", label: { fr: "Ami ou famille", en: "Friend or family" } },
      { value: "facebook", label: { fr: "Facebook", en: "Facebook" } },
      { value: "instagram", label: { fr: "Instagram", en: "Instagram" } },
      { value: "tiktok", label: { fr: "TikTok", en: "TikTok" } },
      { value: "whatsapp", label: { fr: "WhatsApp", en: "WhatsApp" } },
      { value: "search", label: { fr: "Recherche internet", en: "Internet search" } },
      { value: "school_work", label: { fr: "École ou travail", en: "School or work" } },
      { value: "other", label: { fr: "Autre", en: "Other" } },
    ],
  },
];

const MAX_ANSWER_LENGTH = 2000;

// A DRC number typed the local way ("0991234567") gets its +243.
function normalizeTel(value: string): string {
  const digits = value.replace(/\D/g, "");
  return /^0?[1-9]\d{8}$/.test(digits) ? `+243${digits.slice(-9)}` : `+${digits}`;
}

export function isQuestionShown(q: RegistrationQuestion, valueOf: (id: string) => string): boolean {
  return !q.showIf || q.showIf.in.includes(valueOf(q.showIf.id));
}

// Returns the cleaned answers, or the ids of every question that failed.
// Answers to questions that weren't shown are dropped. Runs in the browser
// for inline errors and again on the server.
export function parseRegistrationAnswers(
  formData: FormData,
  questions: RegistrationQuestion[] = LEARNER_PROFILE_QUESTIONS
): { ok: true; answers: Record<string, string> } | { ok: false; questionIds: string[] } {
  const valuesOf = (id: string) =>
    formData.getAll(id).flatMap((v) => (typeof v === "string" && v.trim() ? [v.trim()] : []));
  const answers: Record<string, string> = {};
  const questionIds: string[] = [];

  for (const q of questions) {
    if (!isQuestionShown(q, (id) => valuesOf(id)[0] ?? "")) continue;
    const values = valuesOf(q.id);
    if (values.length === 0) {
      if (q.required) questionIds.push(q.id);
      continue;
    }
    let value = values[0];
    let valid = value.length <= MAX_ANSWER_LENGTH;
    if (q.type === "select" || q.type === "multiselect") {
      const picked = q.type === "select" ? [value] : [...new Set(values)];
      valid = picked.every((v) => q.options.some((o) => o.value === v));
      value = picked.join(",");
    } else if (q.type === "tel") {
      value = normalizeTel(value);
      valid = PHONE_REGEX.test(value);
    } else if (q.type === "checkbox") {
      valid = value === "yes";
    }
    if (valid) answers[q.id] = value;
    else questionIds.push(q.id);
  }
  return questionIds.length > 0 ? { ok: false, questionIds } : { ok: true, answers };
}

// Stored answers as readable label/value pairs, limited to what `audience`
// may see. Call it on the server, so hidden answers never reach the browser.
export function describeAnswers(
  answers: Record<string, string>,
  locale: "fr" | "en",
  audience: AnswerAudience,
  questions: RegistrationQuestion[] = LEARNER_PROFILE_QUESTIONS
): { id: string; label: string; value: string }[] {
  return questions.flatMap((q) => {
    const stored = answers[q.id];
    if (!stored || (audience !== "super_admin" && !q.visibleTo?.includes(audience))) return [];
    let value = stored;
    if (q.type === "select" || q.type === "multiselect") {
      const picked = q.type === "select" ? [stored] : stored.split(",");
      value = picked.map((v) => q.options.find((o) => o.value === v)?.label[locale] ?? v).join(", ");
    } else if (q.type === "checkbox") {
      value = locale === "fr" ? "Oui" : "Yes";
    }
    return [{ id: q.id, label: q.label[locale], value }];
  });
}
