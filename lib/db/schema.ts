import { sql } from "drizzle-orm";
import type { JobSections } from "@/lib/jobs/sections";
import { index, pgTable, pgSequence, primaryKey, text, boolean, jsonb, integer, uniqueIndex } from "drizzle-orm/pg-core";
import type { LessonMedia } from "@/lib/academy/lesson-media";
import type { TextAlign } from "@/lib/types/text-align";
import type { StageDetails } from "@/lib/types/applications";
import type { CertificateSettings } from "@/lib/certificates/settings";
import type { InquiryTopic } from "@/lib/inquiries-topic";

type LocalizedArticle = {
  title: string;
  excerpt: string;
  excerptAlign?: TextAlign;
  body: string[];
  bodyAlign?: TextAlign;
};
type LocalizedJob = {
  title: string;
  location: string;
  type: string;
  // The whole offer before `sections` existed; since then, an optional intro.
  description: string;
  sections?: JobSections;
};
type LocalizedService = {
  name: string;
  tagline: string;
  description: string;
  descriptionAlign?: TextAlign;
  bullets: string[];
};
type Stat = { value: string; fr: string; en: string };
type SubscriptionPricing = Record<"residential" | "business" | "roam" | "250gb", number>;
type SocialLinks = {
  x: string;
  linkedin: string;
  tiktok: string;
  youtube: string;
  github: string;
  whatsappChannel: string;
};
type Office = {
  country: string;
  fr: { city: string; label: string };
  en: { city: string; label: string };
  phone: string;
  whatsapp: string;
};

export const articles = pgTable("articles", {
  slug: text("slug").primaryKey(),
  date: text("date").notNull(),
  image: text("image"),
  fr: jsonb("fr").$type<LocalizedArticle>().notNull(),
  en: jsonb("en").$type<LocalizedArticle>().notNull(),
  viewCount: integer("view_count").notNull().default(0),
  shareCount: integer("share_count").notNull().default(0),
  // Staff ticked "Send to subscribers". Goes out once the publish date has
  // arrived (right away, or via the daily cron for scheduled articles).
  notifySubscribers: boolean("notify_subscribers").notNull().default(false),
  // Set when the send is claimed, so an article is never emailed twice.
  notifiedAt: text("notified_at"),
  notifiedCount: integer("notified_count"),
});

export const jobs = pgTable("jobs", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  // "draft" is never public regardless of dates. "closed" is an explicit
  // early-close override. "open" is further gated by openAt/closeAt below —
  // see getEffectiveJobStatus in lib/db/jobs.ts for the resulting public state.
  status: text("status", { enum: ["open", "closed", "draft"] }).notNull(),
  // Nullable: no schedule means "open" is immediately/indefinitely visible,
  // same as before this column existed. Same nullable-ISO-string convention
  // as AcademyQuiz.availableAt above.
  openAt: text("open_at"),
  closeAt: text("close_at"),
  fr: jsonb("fr").$type<LocalizedJob>().notNull(),
  en: jsonb("en").$type<LocalizedJob>().notNull(),
  createdAt: text("created_at").notNull(),
});

export const inquiries = pgTable("inquiries", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  company: text("company").notNull(),
  position: text("position").notNull(),
  email: text("email").notNull(),
  subject: text("subject").notNull(),
  message: text("message").notNull(),
  // Teachers only see "academy" — see lib/inquiries-topic.ts.
  topic: text("topic").$type<InquiryTopic>().notNull().default("general"),
  createdAt: text("created_at").notNull(),
  read: boolean("read").notNull().default(false),
});

export const applications = pgTable("applications", {
  id: text("id").primaryKey(),
  jobSlug: text("job_slug").notNull(),
  jobTitle: text("job_title").notNull(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull(),
  message: text("message").notNull(),
  cvFileName: text("cv_file_name").notNull(),
  cvUrl: text("cv_url").notNull(),
  createdAt: text("created_at").notNull(),
  stage: text("stage", {
    enum: ["new", "reviewing", "interview", "offer", "hired", "rejected"],
  })
    .notNull()
    .default("new"),
  notes: text("notes"),
  locale: text("locale", { enum: ["fr", "en"] }).notNull().default("fr"),
  stageDetails: jsonb("stage_details").$type<StageDetails>(),
});

export const settings = pgTable("settings", {
  id: text("id").primaryKey(),
  stats: jsonb("stats").$type<Stat[]>().notNull(),
  socialLinks: jsonb("social_links").$type<SocialLinks>().notNull(),
  // Nullable (not notNull): adding a NOT NULL column to an existing row with
  // no default would fail the migration. getSettings() falls back to the
  // static defaults when this is null, same pattern as getBlock/getServices.
  offices: jsonb("offices").$type<Office[]>(),
  // USD cents per Subscription type, super_admin-only (technician proposes
  // via the pending-changes queue). Same nullable/fallback reasoning as
  // offices above.
  starlinkPricing: jsonb("starlink_pricing").$type<SubscriptionPricing>(),
  // USD cents, super_admin-only — the one-time fee a learner pays on the
  // public registration form before their account exists. Same
  // nullable/fallback reasoning as offices above.
  academyRegistrationFeeCents: integer("academy_registration_fee_cents"),
  // Footer and signatory of Academy certificates, super_admin-only.
  certificateSettings: jsonb("certificate_settings").$type<CertificateSettings>(),
  // Who gets WhatsApp messages: nobody, staff only (testing), or everyone who
  // agreed. Super_admin only, on /admin/whatsapp.
  whatsappMode: text("whatsapp_mode", { enum: ["off", "staff", "all"] }).notNull().default("off"),
});

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  // Unique per side, not overall: see the indexes below.
  email: text("email").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role", {
    enum: ["super_admin", "content_editor", "hr_recruiter", "technician", "teacher", "viewer"],
  }).notNull(),
  // Nullable: optional, and existing accounts predate this column. Shown in
  // the admin header (in place of the generic role label) once set.
  name: text("name"),
  mustChangePassword: boolean("must_change_password").notNull().default(true),
  createdAt: text("created_at").notNull(),
  createdBy: text("created_by"),
  lastLoginAt: text("last_login_at"),
  // Nullable: only set when role === "viewer" — same reasoning as
  // settings.offices above (existing rows, no default to backfill with).
  viewerType: text("viewer_type", { enum: ["starlink_client", "academy_student"] }),
  linkedId: text("linked_id"),
  // Nullable: existing rows predate this column. Canonical "+<1-3 digit
  // country code><9 digit local number>" form, no leading zero on the local
  // part — see lib/validation/phone.ts. Self-managed by staff
  // (/admin/my-profile) or set by a super_admin editing the user directly.
  phone: text("phone"),
  // Nullable — bumped on every phone write, by the technician or an admin.
  // Self-service writes are additionally rate-limited to once every
  // PHONE_UPDATE_COOLDOWN_DAYS via lib/auth/phone-cooldown.ts; admin writes
  // bypass that check but still bump this timestamp, resetting the clock.
  phoneUpdatedAt: text("phone_updated_at"),
  // Numbers this person set for one use each. Null = their main number: the
  // one above for staff, the one on the linked record for clients and
  // students. momoPhone only fills in the pay window: they can change it there.
  momoPhone: text("momo_phone"),
  smsPhone: text("sms_phone"),
  whatsappPhone: text("whatsapp_phone"),
  // Copied into every session cookie; a cookie carrying an older number no
  // longer works. Raised in lib/db/users.ts to log an account out everywhere.
  sessionVersion: integer("session_version").notNull().default(1),
  // The document version they last agreed to, and when: the security policy
  // for staff, the terms for learners (lib/policy/agreement.ts). Null = none.
  policyVersion: text("policy_version"),
  policyAgreedAt: text("policy_agreed_at"),
  // When they finished the first-login walkthrough. Null = not seen yet.
  onboardedAt: text("onboarded_at"),
}, (t) => [
  // One person can be staff and a Starlink client with the same email: two
  // accounts, each with its own password, told apart by the login tab.
  uniqueIndex("users_staff_email").on(t.email).where(sql`${t.role} <> 'viewer'`),
  uniqueIndex("users_viewer_email").on(t.email).where(sql`${t.role} = 'viewer'`),
]);

// Generic keyed content for one-off page sections (hero, mission, vision,
// about story, page intros, etc.) — shape varies per key, defined and
// validated in lib/content/blocks.ts, not enforced at the DB layer.
export const contentBlocks = pgTable("content_blocks", {
  key: text("key").primaryKey(),
  fr: jsonb("fr").notNull(),
  en: jsonb("en").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const services = pgTable("services", {
  slug: text("slug").primaryKey(),
  icon: text("icon", {
    enum: [
      "shield",
      "radar",
      "satellite-dish",
      "graduation-cap",
      "search-check",
      "layers",
      "code",
      "server",
      "clapperboard",
    ],
  }).notNull(),
  displayOrder: integer("display_order").notNull().default(0),
  fr: jsonb("fr").$type<LocalizedService>().notNull(),
  en: jsonb("en").$type<LocalizedService>().notNull(),
});

type LocalizedTeamMember = { title: string; bio: string };

export const teamMembers = pgTable("team_members", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  photo: text("photo"),
  displayOrder: integer("display_order").notNull().default(0),
  fr: jsonb("fr").$type<LocalizedTeamMember>().notNull(),
  en: jsonb("en").$type<LocalizedTeamMember>().notNull(),
});

type LocalizedAchievement = { title: string; description: string };

export const achievements = pgTable("achievements", {
  id: text("id").primaryKey(),
  date: text("date").notNull(),
  image1: text("image1"),
  image2: text("image2"),
  fr: jsonb("fr").$type<LocalizedAchievement>().notNull(),
  en: jsonb("en").$type<LocalizedAchievement>().notNull(),
});

// The logos in the homepage "Our valued clients and partners" strip. Seeded
// (drizzle/0033) with the five logos that used to be hardcoded in
// lib/content/clients.ts, so the switch to the CMS changed nothing visually.
export const clientLogos = pgTable("client_logos", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  logo: text("logo").notNull(),
  website: text("website"),
  kind: text("kind", { enum: ["client", "partner"] }).notNull().default("client"),
  visible: boolean("visible").notNull().default(true),
  displayOrder: integer("display_order").notNull().default(0),
});

type StarlinkSite = {
  id: string;
  siteName: string;
  subscriptionType: "residential" | "business" | "roam" | "250gb";
  dishType: "enterprise" | "standard" | "mini";
  installationStatus: "pending" | "scheduled" | "in_progress" | "completed";
  kitOrderRef: string;
  // Per-kit company identifier (STKYYNNNNTDDSS) — see KIT_CLIENT_ID_PATTERN.
  // Nullable: rows saved before this field existed won't have one.
  kitClientId: string | null;
  kitEmail: string;
  kitAcquisitionType: "acquired" | "leased";
  deliveryDate: string | null;
  deploymentStatus: "not_deployed" | "deployed" | "active" | "suspended";
  wifiPassword: string;
  accountPassword: string;
  paymentStatus: "paid" | "pending" | "overdue";
  subscriptionStartDate: string | null;
  // Set when the client self-reports this specific site needing technician
  // help (self-service, no approval flow); cleared back to null once a
  // technician/super_admin resolves it. Per-site (not per-client) since one
  // client can have several sites and only some may need help.
  helpRequestedAt: string | null;
  // Monthly price for this kit in USD cents; null/missing = the plan price
  // from settings.starlinkPricing. Optional: rows predate these fields.
  monthlyPriceCents?: number | null;
  // YYYY-MM-DD start of the next period to bill (e.g. the 18th). Set once,
  // then moved forward one month each time a period is paid.
  billingPeriodStart?: string | null;
};

export const starlinkClients = pgTable("starlink_clients", {
  id: text("id").primaryKey(),
  clientId: text("client_id").notNull().unique(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull(),
  sites: jsonb("sites").$type<StarlinkSite[]>().notNull(),
  // Billing address printed on invoices, one line per line.
  address: text("address").notNull().default(""),
  // Language of the client's invoices and invoice emails.
  locale: text("locale", { enum: ["fr", "en"] }).notNull().default("fr"),
  createdAt: text("created_at").notNull(),
  // Nullable: existing rows predate this column. A null createdBy is treated
  // as "not owned by the editing technician," same as any other author
  // mismatch — see lib/auth/approval.ts.
  createdBy: text("created_by"),
});

// No longer used (see issueReports). One row per resolved help request, written when resolveTechnicianHelpAction
// clears a site's helpRequestedAt — the timestamp itself carries no history
// once cleared, so this is the only record of "who resolved what, when" for
// a client's profile.
export const starlinkHelpHistory = pgTable("starlink_help_history", {
  id: text("id").primaryKey(),
  clientId: text("client_id").notNull(),
  siteId: text("site_id").notNull(),
  // Denormalized snapshot of the site name at resolution time, since a site
  // can be renamed/removed later and this row should still read sensibly.
  siteName: text("site_name").notNull(),
  requestedAt: text("requested_at").notNull(),
  resolvedAt: text("resolved_at").notNull(),
  // Nullable: resolved by a technician/super_admin whose account was later
  // deleted, or (in principle) by a system process with no session.
  resolvedBy: text("resolved_by"),
});

// Problems students and Starlink clients report from their portal. Replaces
// starlinkHelpHistory and StarlinkSite.helpRequestedAt, which are no longer
// used: migration 0064 copied them here.
export const issueReports = pgTable("issue_reports", {
  id: text("id").primaryKey(),
  reporterType: text("reporter_type", { enum: ["student", "client"] }).notNull(),
  // academyEnrollments.studentId, or starlinkClients.id.
  reporterId: text("reporter_id").notNull(),
  // The course or kit it's about, if any, and its name at that time.
  subjectId: text("subject_id"),
  subjectName: text("subject_name").notNull().default(""),
  category: text("category", { enum: ["login", "lesson", "test", "payment", "connection", "account", "other"] }).notNull(),
  // Empty on the old help requests, which had no text.
  message: text("message").notNull(),
  status: text("status", { enum: ["new", "in_progress", "resolved"] }).notNull().default("new"),
  // Shown to the person who sent it.
  answer: text("answer").notNull().default(""),
  // Staff only.
  staffNote: text("staff_note").notNull().default(""),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
  resolvedAt: text("resolved_at"),
  // users.id
  resolvedBy: text("resolved_by"),
}, (t) => [index("issue_reports_reporter").on(t.reporterType, t.reporterId)]);

type AcademyLesson = {
  id: string;
  title: string;
  description: string;
  materialUrl: string | null;
  materialFileName: string | null;
  // Videos and audios, in order. Absent on lessons saved before they existed.
  media?: LessonMedia[];
  // The class schedule — when this lesson opens for classroom (and
  // free-course) students. Null/absent = open, matching lessons' original
  // open-unless-gated default. Self-paced students ignore it; any student
  // can be overridden individually via academyEnrollments.lessonAvailability.
  // See lib/academy/availability.ts.
  availableAt?: string | null;
};
// Shared shape for a module's test and the course's final exam.
// availableAt is a datetime set by super_admin/teacher — null (never
// scheduled) or in the future both mean students can't access it yet. This
// is the opposite default of lessons, which are open unless explicitly
// gated — see AGENTS.md-adjacent comment on the enrollment fee lock for the
// lesson-side rule. Questions are NOT stored here — they live in the
// academyQuizQuestions table, keyed by this quiz's id, so a course row's
// jsonb only carries the quiz's identity/scheduling.
type AcademyQuiz = {
  id: string;
  title: string;
  availableAt: string | null;
  // Absent on tests saved before limits existed. Null/absent = no limit.
  timeLimitMinutes?: number | null;
  // Module tests only: 1 (also when absent) or 2, the best mark counting.
  maxAttempts?: number;
  // When it closes for whoever hasn't started it. Null or absent = never.
  closesAt?: string | null;
  // Videos and audios above the questions. A question can have its own too.
  media?: LessonMedia[];
};
type AcademyModule = { id: string; title: string; lessons: AcademyLesson[]; test: AcademyQuiz | null };
type LocalizedCourseText = { title: string; description: string };

export const academyCourses = pgTable("academy_courses", {
  id: text("id").primaryKey(),
  // 4 super_admin-chosen letters + 2-digit creation year (e.g. CYBR26).
  // Nullable: rows saved before this field existed won't have one, and
  // Postgres unique constraints allow multiple NULLs.
  courseId: text("course_id").unique(),
  slug: text("slug").notNull().unique(),
  fr: jsonb("fr").$type<LocalizedCourseText>().notNull(),
  en: jsonb("en").$type<LocalizedCourseText>().notNull(),
  modules: jsonb("modules").$type<AcademyModule[]>().notNull(),
  // The two learning-mode prices, in USD cents, super_admin-only. Each is
  // nullable/0 = that mode isn't offered; the course is free only when
  // neither is set (see courseHasFee in lib/academy/pricing.ts). The student
  // picks one when paying — see academyEnrollments.learningMode.
  selfPacedFeeCents: integer("self_paced_fee_cents"),
  classroomFeeCents: integer("classroom_fee_cents"),
  // super_admin-only switch: ask learners the profile questions (level, goal,
  // languages, …) before they join — see lib/academy/registration-questions.ts.
  collectsLearnerProfile: boolean("collects_learner_profile").notNull().default(false),
  // The course-wide exam, taken after every module — same shape/rules as a
  // per-module test above. Nullable: most existing courses won't have one.
  finalExam: jsonb("final_exam").$type<AcademyQuiz | null>(),
  // Lowest overall score (0-100) that earns the certificate. Null = the
  // default, see DEFAULT_PASS_MARK in lib/academy/standing.ts.
  passMark: integer("pass_mark"),
  // Total hours, printed on the certificate. Null = not printed.
  durationHours: integer("duration_hours"),
  createdAt: text("created_at").notNull(),
  // Nullable — see starlinkClients.createdBy above; same reasoning.
  createdBy: text("created_by"),
});

// A quiz's questions, keyed by quizId (a module test's or the final exam's
// id — not the course id). Per-variant scalar fields are flat nullable
// columns rather than one polymorphic jsonb blob, so rows stay queryable
// per-question (e.g. `WHERE type = 'free_text'`); the two array-valued
// fields stay jsonb, matching this schema's existing convention for small
// arrays (e.g. academyEnrollments.completedLessonIds) rather than
// introducing Postgres native arrays, which have no precedent here.
export const academyQuizQuestions = pgTable("academy_quiz_questions", {
  id: text("id").primaryKey(),
  quizId: text("quiz_id").notNull(),
  // Display/authoring order within the quiz — questions have no other sort key.
  order: integer("order").notNull(),
  type: text("type", { enum: ["multiple_choice", "multiple_select", "free_text"] }).notNull(),
  text: text("text").notNull(),
  media: jsonb("media").$type<LessonMedia[] | null>(),
  options: jsonb("options").$type<string[] | null>(), // multiple_choice / multiple_select only
  correctOptionIndex: integer("correct_option_index"), // multiple_choice only
  correctOptionIndexes: jsonb("correct_option_indexes").$type<number[] | null>(), // multiple_select only, all-or-nothing set
  rubric: text("rubric"), // free_text only — guidance for the grader
  modelAnswer: text("model_answer"), // free_text only — guidance for the grader
});

// One row per student attempt at a module test or the final exam. Identity
// fields (id, enrollmentId, quizId, submittedAt) are immutable — a second
// attempt is rejected outright, no retakes (lib/actions/academy.ts
// submitQuizAction). scorePercent/gradingStatus/finalizedAt ARE updated in
// place as a teacher grades any written answers, always by recomputing from academyQuizAnswers rows —
// never a freeform overwrite.
export const academyQuizSubmissions = pgTable("academy_quiz_submissions", {
  id: text("id").primaryKey(),
  enrollmentId: text("enrollment_id").notNull(),
  quizId: text("quiz_id").notNull(),
  scorePercent: integer("score_percent").notNull(),
  gradingStatus: text("grading_status", { enum: ["graded", "pending_review"] }).notNull().default("graded"),
  submittedAt: text("submitted_at").notNull(),
  // Set once every free_text answer has been teacher-reviewed. Null while
  // pending_review.
  finalizedAt: text("finalized_at"),
  // 2 for the one retake a student below the pass mark gets.
  attempt: integer("attempt").notNull().default(1),
}, (t) => [
  // Two quick clicks can't hand in two retakes.
  uniqueIndex("academy_quiz_retake_once").on(t.enrollmentId, t.quizId).where(sql`${t.attempt} = 2`),
]);

// One row per test a student is taking: when they started and the answers saved
// so far. `id` becomes the submission's id, so the same attempt
// can't be handed in twice. Without a time limit, the row
// comes with the first saved answer.
export const academyQuizAttempts = pgTable("academy_quiz_attempts", {
  id: text("id").primaryKey(),
  enrollmentId: text("enrollment_id").notNull(),
  quizId: text("quiz_id").notNull(),
  // Same meaning as on academyQuizSubmissions: 2 for the retake.
  attempt: integer("attempt").notNull(),
  startedAt: text("started_at").notNull(),
  // Fixed at the start: changing the limit later doesn't affect them.
  // Null without a time limit.
  expiresAt: text("expires_at"),
  answers: jsonb("answers").$type<Record<string, string[]>>().notNull(),
}, (t) => [uniqueIndex("academy_quiz_attempt_once").on(t.enrollmentId, t.quizId, t.attempt)]);

// One row per question per submission — replaces the old jsonb `answers`
// column on academyQuizSubmissions. questionType is a denormalized snapshot
// of the question at submit time, so a later edit to the question bank
// (e.g. a teacher changing a question's type) can't retroactively
// reinterpret an already-submitted answer.
export const academyQuizAnswers = pgTable("academy_quiz_answers", {
  id: text("id").primaryKey(),
  submissionId: text("submission_id").notNull(),
  questionId: text("question_id").notNull(),
  questionType: text("question_type", { enum: ["multiple_choice", "multiple_select", "free_text"] }).notNull(),
  selectedOptionIndex: integer("selected_option_index"),
  selectedOptionIndexes: jsonb("selected_option_indexes").$type<number[] | null>(),
  freeTextResponse: text("free_text_response"),
  // 0-100, this question's contribution to the submission's overall score.
  scorePercent: integer("score_percent").notNull(),

  // --- From when AI suggested scores (removed): kept for old answers. ---
  aiGradingStatus: text("ai_grading_status", { enum: ["not_applicable", "pending", "graded", "failed"] })
    .notNull()
    .default("not_applicable"),
  aiScorePercent: integer("ai_score_percent"),
  aiRationale: text("ai_rationale"),
  aiGradedAt: text("ai_graded_at"),
  aiError: text("ai_error"), // last failure message, shown to the teacher when aiGradingStatus is "failed"
  reviewStatus: text("review_status", { enum: ["not_applicable", "pending", "approved", "adjusted"] })
    .notNull()
    .default("not_applicable"),
  reviewedBy: text("reviewed_by"),
  reviewedAt: text("reviewed_at"),
  reviewNote: text("review_note"),
});

export const academyEnrollments = pgTable("academy_enrollments", {
  id: text("id").primaryKey(),
  // Not unique: a student enrolled in multiple courses has one row per
  // course, all sharing the same studentId — see getNextStudentId.
  studentId: text("student_id").notNull(),
  studentName: text("student_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull(),
  courseId: text("course_id").notNull(),
  completedLessonIds: jsonb("completed_lesson_ids").$type<string[]>().notNull(),
  certificateIssued: boolean("certificate_issued").notNull().default(false),
  certificateFileUrl: text("certificate_file_url"),
  // Self-service honor system: the student clicks "Pay" and this flips —
  // no payment gateway is involved. See feePaidAt for when.
  feePaid: boolean("fee_paid").notNull().default(false),
  feePaidAt: text("fee_paid_at"),
  // The super admin (users.id) who marked the fee paid by hand. Null when it
  // was paid by mobile money, or marked paid before this column existed.
  feePaidBy: text("fee_paid_by"),
  // The pricing option the student chose, set when they start a payment
  // (initiateAcademyDepositAction) — can't change while a deposit is in
  // flight, so once feePaid flips this is the mode they paid for. Null for
  // free courses and for enrollments that haven't started paying yet.
  learningMode: text("learning_mode", { enum: ["self_paced", "classroom"] }),
  // Per-student lesson availability overrides set by a teacher/super_admin,
  // keyed by lesson id: an ISO datetime = available from then (a past one =
  // open now), null = locked until changed. A lesson with no key follows
  // the default for the student's learning mode — see
  // lib/academy/availability.ts.
  lessonAvailability: jsonb("lesson_availability").$type<Record<string, string | null>>().notNull().default({}),
  // Tests this student missed and may still take: test id -> new closing date.
  testReopenings: jsonb("test_reopenings").$type<Record<string, string>>().notNull().default({}),
  // users.id of who teaches this student, named on the certificate. Null =
  // the course's creator, if they are a teacher.
  teacherId: text("teacher_id"),
  // Which run of the course they joined (academyIntakes). Null = self-paced,
  // or a course without intakes: the course's own dates apply.
  intakeId: text("intake_id"),
  createdAt: text("created_at").notNull(),
  // Nullable — see starlinkClients.createdBy above; same reasoning.
  createdBy: text("created_by"),
});

// One run of a course ("session" in French). Lessons, tests and prices stay on
// the course; only the dates, the places and the teacher belong to the intake.
// Rules: lib/academy/intakes.ts.
export const academyIntakes = pgTable("academy_intakes", {
  id: text("id").primaryKey(),
  courseId: text("course_id").notNull(),
  nameFr: text("name_fr").notNull(),
  nameEn: text("name_en").notNull(),
  startDate: text("start_date").notNull(), // "2027-01-18", like the two below
  endDate: text("end_date").notNull(),
  registrationDeadline: text("registration_deadline").notNull(), // last day to join
  maxPlaces: integer("max_places"), // null = no limit
  teacherId: text("teacher_id"),
  // Lesson or test id -> when it opens (ISO datetime). No key: a lesson opens
  // on the start date, a test stays closed.
  openingDates: jsonb("opening_dates").$type<Record<string, string>>().notNull().default({}),
  // Test id -> when it closes. No key: it doesn't close.
  closingDates: jsonb("closing_dates").$type<Record<string, string>>().notNull().default({}),
  createdAt: text("created_at").notNull(),
  createdBy: text("created_by"),
}, (t) => [index("academy_intakes_course").on(t.courseId)]);

// Certificates the site issued. Names, titles and score are copies from the
// day it was issued: later edits elsewhere must not change what was certified.
export const academyCertificates = pgTable("academy_certificates", {
  id: text("id").primaryKey(),
  number: text("number").notNull().unique(),
  enrollmentId: text("enrollment_id").notNull(),
  studentId: text("student_id").notNull(),
  studentName: text("student_name").notNull(),
  courseTitleFr: text("course_title_fr").notNull(),
  courseTitleEn: text("course_title_en").notNull(),
  language: text("language", { enum: ["fr", "en", "both"] }).notNull(),
  // Null for courses without tests.
  scorePercent: integer("score_percent"),
  fileUrl: text("file_url").notNull(),
  issuedAt: text("issued_at").notNull(),
  issuedBy: text("issued_by").notNull(),
  revokedAt: text("revoked_at"),
  revokedBy: text("revoked_by"),
  revokeReason: text("revoke_reason"),
}, (t) => [
  // One valid certificate per student and course.
  uniqueIndex("academy_certificates_one_valid").on(t.enrollmentId).where(sql`${t.revokedAt} is null`),
]);

type LocalizedTemplateContent = { subject: string; body: string };

// Fixed, code-referenced set of outbound message templates (see
// lib/email/template-registry.ts for the exact keys) — not an
// admin-creatable resource, so `key` is the primary key rather than a
// separate id. Editable only by super_admin/hr_recruiter under
// /admin/templates.
export const messageTemplates = pgTable("message_templates", {
  key: text("key").primaryKey(),
  // Extensible for a later SMS phase without a schema rewrite — unused
  // beyond "email" today.
  channel: text("channel", { enum: ["email"] }).notNull().default("email"),
  fr: jsonb("fr").$type<LocalizedTemplateContent>().notNull(),
  en: jsonb("en").$type<LocalizedTemplateContent>().notNull(),
  updatedAt: text("updated_at").notNull(),
  updatedBy: text("updated_by"),
});

// Generic payment-gateway transaction record — links to either a Starlink
// subscription or an Academy fee via referenceType/referenceId, the same
// generic-reference pattern as pendingChanges.targetTable/targetId above.
// pawapayId is a merchant-generated UUID PawaPay echoes back in every
// callback for that transaction, so it's the idempotency key the callback
// routes upsert on (see lib/db/payments.ts).
export const pawapayTransactions = pgTable("pawapay_transactions", {
  id: text("id").primaryKey(),
  pawapayId: text("pawapay_id").notNull().unique(),
  type: text("type", { enum: ["checkout", "deposit", "payout", "refund"] }).notNull(),
  // Free text, not an enum: PawaPay's exact status vocabulary isn't
  // confirmed yet (no API docs pulled in at implementation time).
  status: text("status").notNull(),
  // String, not integer/float — avoids precision drift; PawaPay's own
  // amount format should be confirmed once real payloads are seen.
  amount: text("amount").notNull(),
  // The full price, when a refer-a-friend discount lowered the amount. The
  // teacher's share is worked out on this. Null = no discount.
  priceBeforeDiscount: text("price_before_discount"),
  currency: text("currency").notNull(),
  payerMsisdn: text("payer_msisdn"),
  // Nullable link to whichever domain object this payment is for. Set by
  // the future outbound-initiation code (lib/pawapay/client.ts, not built
  // yet) before calling PawaPay's API — never guessed at from the callback.
  referenceType: text("reference_type", { enum: ["starlink_subscription", "academy_fee", "academy_registration", "donation"] }),
  referenceId: text("reference_id"),
  rawPayload: jsonb("raw_payload").notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

// A payment receipt for a Starlink site or Academy enrollment — either
// generated automatically the moment a deposit reaches COMPLETED (see
// generateReceiptForDeposit in lib/receipts/generate.ts, called from
// applyDepositOutcome), or attached by staff/super_admin by hand (e.g. a
// historical/offline payment with no PawaPay transaction at all). Unlike
// academyEnrollments.certificateFileUrl (a single column), this is its own
// table because a site/enrollment can accumulate many receipts over time.
// One counter per product line for receipt numbers (REC-CPC-SL-26000,
// REC-CPC-ACAD-26000, …). Postgres sequences rather than max()+1 so the
// webhook and the status-poll fallback can never mint the same number; a
// failed generation may leave a gap, which is acceptable for receipts.
export const starlinkReceiptNumberSeq = pgSequence("starlink_receipt_number_seq", { startWith: 26000 });
export const academyReceiptNumberSeq = pgSequence("academy_receipt_number_seq", { startWith: 26000 });
export const donationReceiptNumberSeq = pgSequence("donation_receipt_number_seq", { startWith: 26000 });

// Invoices replace Invoicely for Starlink: monthly renewals per kit and kit
// sales. INV-CPC-SL-26000 onwards, same scheme as the SL receipts.
export const starlinkInvoiceNumberSeq = pgSequence("starlink_invoice_number_seq", { startWith: 26000 });

export type InvoiceLine = { description: string; quantity: number; rateCents: number };

export const starlinkInvoices = pgTable("starlink_invoices", {
  id: text("id").primaryKey(),
  invoiceNumber: text("invoice_number").notNull().unique(),
  kind: text("kind", { enum: ["subscription", "kit_sale"] }).notNull(),
  // A quotation ("Facture proforma"): never marked paid, never renews.
  proforma: boolean("proforma").notNull().default(false),
  clientId: text("client_id").notNull(), // starlink_clients.id
  siteId: text("site_id"), // the kit, for subscriptions; optional for sales
  locale: text("locale", { enum: ["fr", "en"] }).notNull(),
  issueDate: text("issue_date").notNull(), // YYYY-MM-DD
  dueDate: text("due_date").notNull(),
  // The subscription period this invoice pays for (subscriptions only).
  periodStart: text("period_start"),
  periodEnd: text("period_end"),
  lines: jsonb("lines").$type<InvoiceLine[]>().notNull(),
  totalCents: integer("total_cents").notNull(),
  currency: text("currency").notNull().default("USD"),
  status: text("status", { enum: ["unpaid", "paid", "void"] }).notNull(),
  paidAt: text("paid_at"),
  // How it was paid, e.g. "M-Pesa ref QX12…" or a PawaPay deposit id.
  paymentNote: text("payment_note"),
  // The mobile money deposit that paid it. Unique, so a deposit reported
  // twice (webhook + status poll) can only ever settle one invoice once.
  pawapayTransactionId: text("pawapay_transaction_id").unique(),
  note: text("note"), // extra text printed on the invoice
  fileUrl: text("file_url"),
  fileName: text("file_name"),
  sentAt: text("sent_at"),
  sentTo: text("sent_to"),
  createdAt: text("created_at").notNull(),
  createdBy: text("created_by"),
});

export const receipts = pgTable("receipts", {
  id: text("id").primaryKey(),
  // e.g. "REC-CPC-SL-26000" — set only for auto-generated receipts; staff
  // uploads carry whatever numbering is printed on their own file.
  receiptNumber: text("receipt_number").unique(),
  referenceType: text("reference_type", { enum: ["starlink_subscription", "academy_fee", "academy_registration", "donation"] }).notNull(),
  referenceId: text("reference_id").notNull(),
  // Set only for an auto-generated receipt — lets generateReceiptForDeposit
  // check "have I already made a receipt for this transaction?" idempotently,
  // since the webhook and the status-poll fallback can both resolve the same
  // deposit to COMPLETED.
  pawapayTransactionId: text("pawapay_transaction_id"),
  source: text("source", { enum: ["auto_generated", "staff_uploaded"] }).notNull(),
  fileUrl: text("file_url").notNull(),
  fileName: text("file_name"),
  // Snapshotted from the transaction at generation time for auto receipts;
  // null for staff uploads, which may have no linked transaction at all.
  amount: text("amount"),
  currency: text("currency"),
  createdAt: text("created_at").notNull(),
  createdBy: text("created_by"), // null for system-generated
});

// A create/edit by "technician"/"teacher" to a record they didn't create
// waits here for a super_admin to approve or reject — see lib/auth/approval.ts
// for the rule and lib/actions/pending-changes.ts for the review actions.
export const pendingChanges = pgTable("pending_changes", {
  id: text("id").primaryKey(),
  targetTable: text("target_table", {
    enum: [
      "starlink_client",
      "academy_course",
      "academy_enrollment",
      "starlink_pricing",
      "article",
      "team_member",
      "service",
      "achievement",
      "client_logo",
      "settings",
      "content_block",
    ],
  }).notNull(),
  targetId: text("target_id").notNull(),
  // The full proposed record, same shape the upsert action already builds —
  // applying an approval is a straight upsert of this blob, no field-level
  // diff/patch system needed.
  proposedData: jsonb("proposed_data").notNull(),
  proposedBy: text("proposed_by").notNull(),
  proposedAt: text("proposed_at").notNull(),
  status: text("status", { enum: ["pending", "approved", "rejected"] })
    .notNull()
    .default("pending"),
  reviewedBy: text("reviewed_by"),
  reviewedAt: text("reviewed_at"),
  reviewNote: text("review_note"),
});

// A learner's public self-registration (/[locale]/academy/register) — the
// form answers wait here until the one-time registration fee is paid (or a
// super_admin approves it by hand), at which point activateAcademyApplication
// (lib/academy/registration.ts) creates their login and enrollments. Kept
// separate from academyEnrollments so unpaid/abandoned forms never show up
// as students.
export const academyApplications = pgTable("academy_applications", {
  id: text("id").primaryKey(),
  // Unguessable — the only credential the (not yet logged in) applicant has
  // for their status page, so it's never the row id.
  token: text("token").notNull().unique(),
  status: text("status", {
    enum: ["pending_payment", "payment_failed", "paid", "completed", "rejected"],
  }).notNull(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull(),
  locale: text("locale", { enum: ["fr", "en"] }).notNull(),
  courseIds: jsonb("course_ids").$type<string[]>().notNull(),
  // Extra form questions keyed by question id (see
  // lib/academy/registration-questions.ts) — jsonb so new questions never
  // need a migration.
  answers: jsonb("answers").$type<Record<string, string>>().notNull().default({}),
  // Snapshotted at submission so a later price change can't alter what this
  // applicant was quoted.
  feeCents: integer("fee_cents").notNull(),
  // Set on activation.
  studentId: text("student_id"),
  userId: text("user_id"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
  // Set when a super_admin approves/rejects by hand; null for applications
  // activated by a completed payment.
  reviewedBy: text("reviewed_by"),
  reviewedAt: text("reviewed_at"),
  reviewNote: text("review_note"),
  // The referral code from the friend's "refer a friend" link, if they came
  // through one (see academyReferralCodes). Credited on activation.
  referralCode: text("referral_code"),
  // users.id of the teacher whose registration link they came through (see
  // academyTeacherLinks). Copied to their enrollments on activation.
  teacherId: text("teacher_id"),
  // Course id -> the intake they picked, for the courses that have intakes.
  intakeIds: jsonb("intake_ids").$type<Record<string, string>>().notNull().default({}),
  // The terms they agreed to on the form, and when. Copied to their account on
  // activation; null = applied before the box existed, so asked at first login.
  termsVersion: text("terms_version"),
  termsAgreedAt: text("terms_agreed_at"),
  // Ticked "notify me on WhatsApp too". Becomes a phoneConsents row on activation.
  whatsappOptIn: boolean("whatsapp_opt_in").notNull().default(false),
});

// Answers to the learner-profile questions, one row per student (not on
// academyEnrollments: those rows are sent whole to client components that
// teachers see, and answers include guardian contacts of minors). Who may
// see which answer: describeAnswers in lib/academy/registration-questions.ts.
export const academyLearnerProfiles = pgTable("academy_learner_profiles", {
  studentId: text("student_id").primaryKey(),
  answers: jsonb("answers").$type<Record<string, string>>().notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

// Each learner's personal refer-a-friend code, keyed by Student ID (a
// learner has one row per course in academyEnrollments, so the code can't
// live there). Created the first time the learner sees their link.
export const academyReferralCodes = pgTable("academy_referral_codes", {
  studentId: text("student_id").primaryKey(),
  code: text("code").notNull().unique(),
  createdAt: text("created_at").notNull(),
});

// The courses each teacher may open, given by a super admin
// (lib/academy/teacher-access.ts).
export const academyCourseTeachers = pgTable(
  "academy_course_teachers",
  {
    courseId: text("course_id").notNull(),
    teacherId: text("teacher_id").notNull(),
  },
  (t) => [primaryKey({ columns: [t.courseId, t.teacherId] })]
);

// What a teacher says about themselves on "My Profile". Their students see it,
// except `sharePhone` = false hides the phone number (kept in users).
export const academyTeacherProfiles = pgTable("academy_teacher_profiles", {
  teacherId: text("teacher_id").primaryKey(),
  // Free text, replaced by `teaches`. No longer read or written.
  speciality: text("speciality").notNull().default(""),
  teaches: jsonb("teaches").$type<string[]>().notNull().default([]), // course ids
  qualifications: text("qualifications").notNull(),
  bio: text("bio").notNull(),
  languages: jsonb("languages").$type<string[]>().notNull(),
  // Replaced by `availableHours`, like the three below. No longer read or written.
  availability: text("availability").notNull().default(""),
  availableDays: jsonb("available_days").$type<string[]>().notNull().default([]),
  availableFrom: text("available_from").notNull().default(""), // "14:00"
  availableTo: text("available_to").notNull().default(""),
  // When students can reach them: { mon: { from: "14:00", to: "18:00" } }
  availableHours: jsonb("available_hours").$type<Record<string, { from: string; to: string }>>().notNull().default({}),
  sharePhone: boolean("share_phone").notNull(),
  // Which one-time details (ONE_TIME_FIELDS) the teacher has already changed.
  ownChanges: jsonb("own_changes").$type<string[]>().notNull().default([]),
  updatedAt: text("updated_at").notNull(),
});

// Each teacher's personal registration link code (lib/db/teacher-links.ts).
export const academyTeacherLinks = pgTable("academy_teacher_links", {
  teacherId: text("teacher_id").primaryKey(),
  code: text("code").notNull().unique(),
  createdAt: text("created_at").notNull(),
});

// One row per friend whose account was created through a learner's link
// (lib/academy/referrals.ts). rewardGranted is false when the referrer
// already held an unused discount ("one at a time"). The discount is
// reserved by a mobile money deposit (reservedPawapayId) and only marked
// redeemed when that deposit completes, so a failed payment frees it again.
export const academyReferrals = pgTable("academy_referrals", {
  id: text("id").primaryKey(),
  referrerStudentId: text("referrer_student_id").notNull(),
  referredApplicationId: text("referred_application_id").notNull().unique(),
  referredStudentId: text("referred_student_id").notNull(),
  rewardGranted: boolean("reward_granted").notNull(),
  // What the referrer pays, in % of the price, fixed when it's earned: later
  // changes to REFERRAL_PAY_PERCENT leave earned discounts as promised. The
  // default is what applied before this column existed.
  payPercent: integer("pay_percent").notNull().default(60),
  reservedPawapayId: text("reserved_pawapay_id"),
  redeemedAt: text("redeemed_at"),
  redeemedEnrollmentId: text("redeemed_enrollment_id"),
  createdAt: text("created_at").notNull(),
});

// One counter per login-ID kind ("ac" = Academy, "sl" = Starlink) per year,
// for cpc<kind><NNN><YY>@cyberpolco.com logins. A table rather than a
// Postgres sequence because the count restarts every year; bumped with a
// single atomic upsert (see nextLoginId in lib/db/login-ids.ts) so two
// simultaneous activations can never mint the same id.
export const loginIdCounters = pgTable(
  "login_id_counters",
  {
    kind: text("kind", { enum: ["ac", "sl"] }).notNull(),
    year: integer("year").notNull(),
    last: integer("last").notNull(),
  },
  (t) => [primaryKey({ columns: [t.kind, t.year] })]
);

// Single-use "forgot password" links. Only a SHA-256 of the token is
// stored, so a leaked DB row can't be turned back into a working link.
export const passwordResetTokens = pgTable("password_reset_tokens", {
  tokenHash: text("token_hash").primaryKey(),
  userId: text("user_id").notNull(),
  expiresAt: text("expires_at").notNull(),
  usedAt: text("used_at"),
  createdAt: text("created_at").notNull(),
});

// A one-time gift made on the public /donate page and paid by mobile money
// (PawaPay, referenceType "donation"). The token is the donor's private link
// to their status/thank-you page — the same pattern as academyApplications.
// Unpaid rows are deleted after 30 days by the daily cleanup cron.
export const donations = pgTable("donations", {
  id: text("id").primaryKey(),
  token: text("token").notNull().unique(),
  status: text("status", { enum: ["pending_payment", "payment_failed", "completed"] }).notNull(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull(),
  amountCents: integer("amount_cents").notNull(),
  // Optional note from the donor — shown to staff only, never on the wall.
  message: text("message"),
  // Donor opted in to appear on the public supporters wall (name only).
  showOnWall: boolean("show_on_wall").notNull().default(false),
  // Staff can take a name off the wall without touching the donor's choice.
  hiddenByStaff: boolean("hidden_by_staff").notNull().default(false),
  locale: text("locale", { enum: ["fr", "en"] }).notNull(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
  completedAt: text("completed_at"),
  // Set once the thank-you has gone out, so webhook + poll never send twice.
  thankedAt: text("thanked_at"),
  // Ticked "thank me on WhatsApp too". Covers that one message only.
  whatsappOptIn: boolean("whatsapp_opt_in").notNull().default(false),
});

// Whether a phone number agreed to WhatsApp messages. Per number, not per
// account: a changed number has to agree again. No row = never asked;
// "invited" = asked by email, no answer yet. Only "on" gets messages.
export const phoneConsents = pgTable("phone_consents", {
  // Canonical form, see lib/validation/phone.ts.
  phone: text("phone").primaryKey(),
  status: text("status", { enum: ["on", "off", "invited"] }).notNull(),
  // The language its messages are written in.
  locale: text("locale", { enum: ["fr", "en"] }).notNull(),
  // Where the last answer came from.
  source: text("source", { enum: ["portal", "registration", "reply", "invitation"] }).notNull(),
  updatedAt: text("updated_at").notNull(),
});

// Every WhatsApp/SMS notification (lib/messaging/notify.ts). The unique key
// stops the same event being sent twice.
export const phoneMessages = pgTable(
  "phone_messages",
  {
    id: text("id").primaryKey(),
    dedupeKey: text("dedupe_key").notNull().unique(),
    phone: text("phone").notNull(),
    // Where the SMS backup goes, if not to the same number.
    smsPhone: text("sms_phone"),
    template: text("template").notNull(),
    // Without the "reply STOP" line. Emptied after 90 days.
    body: text("body").notNull(),
    // Falls back to SMS when WhatsApp fails.
    urgent: boolean("urgent").notNull().default(false),
    status: text("status", { enum: ["queued", "sent", "failed"] }).notNull(),
    channel: text("channel", { enum: ["whatsapp", "sms"] }).notNull().default("whatsapp"),
    // Why WhatsApp failed: a short code, never message text.
    reason: text("reason"),
    // Africa's Talking's id for the SMS, and what it reported since (null = nothing final yet).
    smsId: text("sms_id").unique(),
    smsStatus: text("sms_status", { enum: ["delivered", "failed"] }),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [index("phone_messages_created_idx").on(table.createdAt), index("phone_messages_phone_idx").on(table.phone)]
);

// People who asked to be emailed when a new article is published. Double
// opt-in: "pending" until they click the link in the confirmation email.
export const articleSubscribers = pgTable("article_subscribers", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  locale: text("locale", { enum: ["fr", "en"] }).notNull(),
  status: text("status", { enum: ["pending", "confirmed", "unsubscribed"] }).notNull(),
  // Secret in the confirm and unsubscribe links.
  token: text("token").notNull().unique(),
  createdAt: text("created_at").notNull(),
  confirmedAt: text("confirmed_at"),
  unsubscribedAt: text("unsubscribed_at"),
});

// Who did what (lib/activity/log.ts). A trigger (migration 0040) refuses
// updates, and deletes of anything newer than 365 days. No foreign keys: an
// entry has to outlive the account it is about.
export const activityLog = pgTable(
  "activity_log",
  {
    id: text("id").primaryKey(),
    at: text("at").notNull(),
    // Null when it isn't a known account, e.g. a failed login.
    actorId: text("actor_id"),
    actorEmail: text("actor_email"),
    actorRole: text("actor_role"),
    action: text("action").notNull(),
    target: text("target"),
    targetId: text("target_id"),
    details: text("details"),
    ip: text("ip"),
  },
  (table) => [index("activity_log_at_idx").on(table.at)]
);

// Things that went wrong in the background and need someone at Cyber PolCo
// to look (lib/problems/report.ts). One open row per `key`: the same problem
// happening again raises its count instead of adding a row. Holds no error
// text and no names: IDs, receipt numbers and plain-language wording only.
export const problems = pgTable(
  "problems",
  {
    id: text("id").primaryKey(),
    key: text("key").notNull(),
    severity: text("severity", { enum: ["urgent", "daily"] }).notNull(),
    title: text("title").notNull(),
    details: text("details").notNull(),
    // Admin page to open, e.g. "/admin/starlink".
    link: text("link").notNull(),
    count: integer("count").notNull().default(1),
    firstAt: text("first_at").notNull(),
    lastAt: text("last_at").notNull(),
    // Last time an email about it went out; null means still to be emailed.
    emailedAt: text("emailed_at"),
    resolvedAt: text("resolved_at"),
    resolvedBy: text("resolved_by"),
  },
  (table) => [uniqueIndex("problems_open_key_idx").on(table.key).where(sql`${table.resolvedAt} is null`)]
);
