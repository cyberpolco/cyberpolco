// Shared between server and client code for the hiring board — deliberately
// has zero imports of lib/db/client (or anything that touches DATABASE_URL),
// since client components need Stage/STAGES/Application without pulling the
// server-only DB connection into the browser bundle.

export type Stage = "new" | "reviewing" | "interview" | "offer" | "hired" | "rejected";

export const STAGES: { value: Stage; label: string }[] = [
  { value: "new", label: "New" },
  { value: "reviewing", label: "Reviewing" },
  { value: "interview", label: "Interview" },
  { value: "offer", label: "Offer" },
  { value: "hired", label: "Hired" },
  { value: "rejected", label: "Rejected" },
];

export type Application = {
  id: string;
  jobSlug: string;
  jobTitle: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  cvFileName: string;
  cvUrl: string;
  createdAt: string;
  stage: Stage;
  notes: string | null;
  // Language the candidate applied in; their stage emails default to it.
  locale: "fr" | "en";
  // What HR set when moving the candidate into each emailed stage.
  stageDetails: StageDetails | null;
};

// Stages that send the candidate an email (editable before it goes out).
export type EmailStage = "interview" | "offer" | "hired" | "rejected";
export const EMAIL_STAGES: EmailStage[] = ["interview", "offer", "hired", "rejected"];
export function isEmailStage(stage: Stage): stage is EmailStage {
  return (EMAIL_STAGES as Stage[]).includes(stage);
}

export type InterviewFormat = "online" | "in_person" | "phone";

export type InterviewDetails = {
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  format: InterviewFormat;
  // Meeting link for online, address for in person, number for phone.
  location: string;
  message: string;
};

export type OfferDetails = {
  compensationType: "salary" | "share";
  salaryAmount: string;
  salaryCurrency: "USD" | "CDF";
  salaryPeriod: "month" | "year";
  sharePercent: string;
  // What the percentage is of, e.g. "of the revenue from projects you deliver".
  shareBasis: string;
  startDate: string;
  respondBy: string;
  message: string;
};

export type HiredDetails = {
  startDate: string;
  startTime: string;
  location: string;
  contactPerson: string;
  message: string;
};

export type RejectedDetails = { message: string };

export type StageDetailsFor = {
  interview: InterviewDetails;
  offer: OfferDetails;
  hired: HiredDetails;
  rejected: RejectedDetails;
};

// Recorded alongside the details: when the candidate was emailed, if at all.
export type StageEmailRecord = { savedAt: string; emailedAt?: string; emailSubject?: string; emailedBy?: string };

export type StageDetails = { [S in EmailStage]?: StageDetailsFor[S] & StageEmailRecord };

// Forward-only pipeline: each stage may only advance one step to the next
// stage, or move to "rejected" from anywhere (a candidate can be passed on
// at any point, not just after an offer). "hired" and "rejected" are
// terminal. A super admin can also send a candidate in "interview", "hired"
// or "rejected" back to "new" to consider them again from scratch.
const ALLOWED_NEXT_STAGES: Record<Stage, Stage[]> = {
  new: ["reviewing", "rejected"],
  reviewing: ["interview", "rejected"],
  interview: ["offer", "rejected"],
  offer: ["hired", "rejected"],
  hired: [],
  rejected: [],
};

// Stages that can go back to "new" — super admin only.
const REOPEN_STAGES: Stage[] = ["interview", "hired", "rejected"];

export function isReopenTransition(from: Stage, to: Stage): boolean {
  return to === "new" && REOPEN_STAGES.includes(from);
}

export function isValidStageTransition(
  from: Stage,
  to: Stage,
  { canReopen = false }: { canReopen?: boolean } = {}
): boolean {
  if (isReopenTransition(from, to)) return canReopen;
  return ALLOWED_NEXT_STAGES[from].includes(to);
}
