import { PDFDocument } from "pdf-lib";
import { COMPANY, GREEN, NAVY, PAGE_LEFT, PAGE_RIGHT, WHITE, addBrandedPage } from "@/lib/receipts/pdf-kit";
import { SITE_TIME_ZONE } from "@/lib/utils/date-format";

const LABELS = {
  en: {
    title: "Proof of Registration",
    badge: "REGISTERED",
    intro: (name: string) =>
      `This document confirms that ${name} is registered as a learner at Cyber PolCo Academy.`,
    learner: "Learner",
    details: "Registration details",
    name: "Full name",
    email: "Email",
    phone: "Phone",
    studentId: "Student ID",
    loginId: "Login ID",
    date: "Registration date",
    receipt: "Registration fee receipt",
    courses: "Courses",
    noCourses: "No course selected yet",
    note:
      "Sign in at www.cyberpolco.com/admin/login with your Login ID to follow your courses. " +
      "The receipt for your registration fee is on the next page.",
  },
  fr: {
    title: "Attestation d'inscription",
    badge: "INSCRIT",
    intro: (name: string) =>
      `Le présent document atteste que ${name} est inscrit(e) comme apprenant(e) à Cyber PolCo Academy.`,
    learner: "Apprenant(e)",
    details: "Détails de l'inscription",
    name: "Nom complet",
    email: "E-mail",
    phone: "Téléphone",
    studentId: "Matricule",
    loginId: "Identifiant de connexion",
    date: "Date d'inscription",
    receipt: "Reçu des frais d'inscription",
    courses: "Cours",
    noCourses: "Aucun cours sélectionné pour l'instant",
    note:
      "Connectez-vous sur www.cyberpolco.com/admin/login avec votre identifiant pour suivre vos cours. " +
      "Le reçu de vos frais d'inscription figure à la page suivante.",
  },
} as const;

function formatDate(date: Date, locale: "fr" | "en"): string {
  return new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: SITE_TIME_ZONE,
  }).format(date);
}

// One A4 page, same letterhead as the receipt it's sent with (see
// lib/receipts/generate.ts). Pure: no DB/network, so it can be previewed.
export async function buildRegistrationProofPdf(input: {
  locale: "fr" | "en";
  studentName: string;
  email: string;
  phone: string;
  studentId: string;
  loginId: string;
  courseTitles: string[];
  registeredAt: Date;
  receiptNumber: string | null;
}): Promise<Uint8Array> {
  const t = LABELS[input.locale];
  const doc = await PDFDocument.create();
  doc.setTitle(`${t.title} — ${input.studentId}`);
  doc.setAuthor(COMPANY.name);
  const { font, bold, logo, page, text, rule, wrap, footer } = await addBrandedPage(doc);
  const left = PAGE_LEFT;
  const right = PAGE_RIGHT;

  // Title + badge + logo
  text(t.title, left, 770, { size: 22, f: bold });
  const badgeW = bold.widthOfTextAtSize(t.badge, 9) + 16;
  const badgeX = left + bold.widthOfTextAtSize(t.title, 22) + 12;
  page.drawRectangle({ x: badgeX, y: 771, width: badgeW, height: 18, color: GREEN });
  text(t.badge, badgeX, 776, { size: 9, f: bold, color: WHITE, align: "center", width: badgeW });
  page.drawImage(logo, { x: right - 78, y: 718, width: 78, height: 78 });

  let y = 690;
  for (const line of wrap(t.intro(input.studentName), font, 10.5, right - left - 100)) {
    text(line, left, y, { size: 10.5 });
    y -= 15;
  }

  // Details table
  y -= 20;
  page.drawRectangle({ x: left, y: y - 6, width: right - left, height: 22, color: NAVY });
  text(t.details, left + 10, y, { f: bold, size: 10, color: WHITE });
  y -= 26;
  const rows: [string, string][] = [
    [t.name, input.studentName],
    [t.studentId, input.studentId],
    [t.loginId, input.loginId],
    [t.email, input.email],
    [t.phone, input.phone],
    [t.date, formatDate(input.registeredAt, input.locale)],
    ...(input.receiptNumber ? ([[t.receipt, input.receiptNumber]] as [string, string][]) : []),
  ];
  for (const [label, value] of rows) {
    text(label, left + 10, y, { f: bold, size: 9.5 });
    text(value, left + 170, y, { size: 9.5 });
    y -= 8;
    rule(y);
    y -= 15;
  }

  // Courses
  y -= 15;
  page.drawRectangle({ x: left, y: y - 6, width: right - left, height: 22, color: NAVY });
  text(t.courses, left + 10, y, { f: bold, size: 10, color: WHITE });
  y -= 26;
  const titles = input.courseTitles.length ? input.courseTitles : [t.noCourses];
  titles.forEach((title, i) => {
    const lines = wrap(title, font, 9.5, right - left - 40);
    text(input.courseTitles.length ? `${i + 1}.` : "-", left + 10, y, { f: bold, size: 9.5 });
    lines.forEach((line, j) => text(line, left + 30, y - j * 13, { size: 9.5 }));
    y -= 13 * (lines.length - 1) + 8;
    rule(y);
    y -= 15;
  });

  // Note
  y -= 15;
  for (const line of wrap(t.note, font, 8.5, right - left)) {
    text(line, left, y);
    y -= 11;
  }

  footer();
  return doc.save();
}
