// Pure helpers for the emails sent when a candidate moves to Interview,
// Offer, Hired or Rejected: checking what HR filled in, and turning it into
// template variables. No DB or email imports, so it's unit-testable and the
// form can share EMPTY_DETAILS.
import { escapeHtml } from "@/lib/email/escape-html";
import type { TemplateKey } from "@/lib/email/template-registry";
import type {
  EmailStage,
  HiredDetails,
  InterviewDetails,
  InterviewFormat,
  OfferDetails,
  RejectedDetails,
  StageDetailsFor,
} from "@/lib/types/applications";

// All candidate stage emails come from (and are answered at) HR.
export { HR_FROM, HR_ADDRESS } from "@/lib/email/senders";

export const STAGE_TEMPLATE: Record<EmailStage, TemplateKey> = {
  interview: "application_interview",
  offer: "application_offer",
  hired: "application_hired",
  rejected: "application_rejected",
};

export const EMPTY_DETAILS: StageDetailsFor = {
  interview: { date: "", time: "", format: "online", location: "", message: "" },
  offer: {
    compensationType: "salary",
    salaryAmount: "",
    salaryCurrency: "USD",
    salaryPeriod: "month",
    sharePercent: "",
    shareBasis: "",
    startDate: "",
    respondBy: "",
    message: "",
  },
  hired: { startDate: "", startTime: "", location: "", contactPerson: "", message: "" },
  rejected: { message: "" },
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX = 2000;

const str = (v: unknown, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const pick = <T extends string>(v: unknown, options: readonly T[], fallback: T): T =>
  options.includes(v as T) ? (v as T) : fallback;

type Parsed<S extends EmailStage> = { ok: true; details: StageDetailsFor[S] } | { ok: false; message: string };

/**
 * Normalises what the form sent. With `requireComplete` (the email is being
 * sent) every field the email mentions must be filled in; moving without an
 * email saves whatever was entered.
 */
export function parseStageDetails<S extends EmailStage>(stage: S, raw: unknown, requireComplete: boolean): Parsed<S> {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const fail = (message: string) => ({ ok: false as const, message });
  const done = (details: StageDetailsFor[EmailStage]) => ({ ok: true as const, details: details as StageDetailsFor[S] });

  if (stage === "interview") {
    const d: InterviewDetails = {
      date: str(r.date),
      time: str(r.time),
      format: pick<InterviewFormat>(r.format, ["online", "in_person", "phone"], "online"),
      location: str(r.location, 500),
      message: str(r.message, MAX),
    };
    if (requireComplete) {
      if (!DATE.test(d.date)) return fail("Set the interview date.");
      if (!TIME.test(d.time)) return fail("Set the interview time.");
      if (!d.location) {
        return fail(d.format === "online" ? "Add the meeting link." : d.format === "phone" ? "Add the phone number." : "Add the address.");
      }
    }
    return done(d);
  }

  if (stage === "offer") {
    const d: OfferDetails = {
      compensationType: pick(r.compensationType, ["salary", "share"] as const, "salary"),
      salaryAmount: str(r.salaryAmount, 30),
      salaryCurrency: pick(r.salaryCurrency, ["USD", "CDF"] as const, "USD"),
      salaryPeriod: pick(r.salaryPeriod, ["month", "year"] as const, "month"),
      sharePercent: str(r.sharePercent, 10),
      shareBasis: str(r.shareBasis),
      startDate: str(r.startDate),
      respondBy: str(r.respondBy),
      message: str(r.message, MAX),
    };
    if (requireComplete) {
      if (d.compensationType === "salary") {
        const n = Number(d.salaryAmount.replace(/[\s,]/g, ""));
        if (!(n > 0)) return fail("Enter the salary amount.");
      } else {
        const p = Number(d.sharePercent.replace(",", "."));
        if (!(p > 0 && p <= 100)) return fail("Enter the share as a percentage between 0 and 100.");
        if (!d.shareBasis) return fail("Say what the percentage is of (e.g. revenue from your projects).");
      }
      if (!DATE.test(d.startDate)) return fail("Set the start date.");
      if (!DATE.test(d.respondBy)) return fail("Set the date the candidate must reply by.");
    }
    return done(d);
  }

  if (stage === "hired") {
    const d: HiredDetails = {
      startDate: str(r.startDate),
      startTime: str(r.startTime),
      location: str(r.location, 500),
      contactPerson: str(r.contactPerson),
      message: str(r.message, MAX),
    };
    if (requireComplete) {
      if (!DATE.test(d.startDate)) return fail("Set the first day.");
      if (!TIME.test(d.startTime)) return fail("Set the time to arrive.");
      if (!d.location) return fail("Add where to go on the first day (address or link).");
      if (!d.contactPerson) return fail("Add who the new hire should ask for.");
    }
    return done(d);
  }

  const d: RejectedDetails = { message: str(r.message, MAX) };
  return done(d);
}

export function formatLongDate(date: string, locale: "fr" | "en"): string {
  if (!DATE.test(date)) return escapeHtml(date);
  return new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

/** A time as HR typed it (HH:mm), labelled with the time zone it is in. */
export function formatKinshasaTime(time: string, locale: "fr" | "en"): string {
  const zone = locale === "fr" ? "heure de Kinshasa, UTC+1" : "Kinshasa Time, UTC+1";
  return `${escapeHtml(time)} (${zone})`;
}

// A link becomes clickable; anything else is shown as typed.
function placeHtml(value: string): string {
  const safe = escapeHtml(value);
  return /^https?:\/\/\S+$/i.test(value) ? `<a href="${safe}">${safe}</a>` : safe;
}

// The optional note from HR, as paragraphs; empty when there isn't one.
function messageHtml(message: string): string {
  return message
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br />")}</p>`)
    .join("");
}

const FORMAT_LABEL: Record<InterviewFormat, { fr: string; en: string }> = {
  online: { fr: "En ligne (visioconférence)", en: "Online (video call)" },
  in_person: { fr: "En présentiel", en: "In person" },
  phone: { fr: "Par téléphone", en: "By phone" },
};

export function compensationText(d: OfferDetails, locale: "fr" | "en"): string {
  if (d.compensationType === "share") {
    const pct = d.sharePercent.replace(".", locale === "fr" ? "," : ".");
    return locale === "fr" ? `${pct} % ${d.shareBasis}` : `${pct}% ${d.shareBasis}`;
  }
  const n = Number(d.salaryAmount.replace(/[\s,]/g, ""));
  const amount = Number.isFinite(n)
    ? new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-US", { maximumFractionDigits: 2 }).format(n)
    : d.salaryAmount;
  const period =
    locale === "fr" ? (d.salaryPeriod === "year" ? "par an" : "par mois") : d.salaryPeriod === "year" ? "per year" : "per month";
  return `${amount} ${d.salaryCurrency} ${period}`;
}

/** Template variables for a stage email; every value is already HTML-safe. */
export function stageEmailVars<S extends EmailStage>(
  stage: S,
  details: StageDetailsFor[S],
  locale: "fr" | "en",
  candidate: { name: string; jobTitle: string }
): Record<string, string> {
  const base = {
    name: escapeHtml(candidate.name),
    jobTitle: escapeHtml(candidate.jobTitle),
    message: messageHtml(details.message),
  };
  if (stage === "interview") {
    const d = details as InterviewDetails;
    return {
      ...base,
      interviewDate: formatLongDate(d.date, locale),
      interviewTime: formatKinshasaTime(d.time, locale),
      interviewFormat: FORMAT_LABEL[d.format][locale],
      interviewLocation: placeHtml(d.location),
    };
  }
  if (stage === "offer") {
    const d = details as OfferDetails;
    return {
      ...base,
      compensation: escapeHtml(compensationText(d, locale)),
      startDate: formatLongDate(d.startDate, locale),
      respondBy: formatLongDate(d.respondBy, locale),
    };
  }
  if (stage === "hired") {
    const d = details as HiredDetails;
    return {
      ...base,
      startDate: formatLongDate(d.startDate, locale),
      startTime: formatKinshasaTime(d.startTime, locale),
      reportLocation: placeHtml(d.location),
      contactPerson: escapeHtml(d.contactPerson),
    };
  }
  return base;
}
