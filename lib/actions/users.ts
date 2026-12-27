"use server";

import crypto from "crypto";
import { clearLoginAttempts } from "@/lib/auth/login-lockout";
import { hashPassword } from "@/lib/auth/password";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { logActivity } from "@/lib/activity/log";
import { requireRole } from "@/lib/auth/rbac";
import { roleLabel, ROLES, type Role } from "@/lib/auth/roles";
import {
  saveUser,
  deleteUser,
  endUserSessions,
  getUserByEmail,
  getUserById,
  countSuperAdmins,
  sideOfRole,
  type ViewerType,
} from "@/lib/db/users";
import { deleteTeacherProfile } from "@/lib/db/teacher-profiles";
import { phoneInputSchema, composePhone } from "@/lib/validation/phone";
import { isLoginId } from "@/lib/content/login-id-format";
import { nextLoginId } from "@/lib/db/login-ids";
import { getAcademyEnrollmentById, getEnrollmentsByStudentId } from "@/lib/db/academy";
import { sendLearnerAccountEmail } from "@/lib/academy/registration";
import { assignStudentLoginId } from "@/lib/academy/login-migration";
import { OWN_NUMBER_FIELDS, parseOwnNumbers, type OwnNumbers } from "@/lib/messaging/own-numbers";
import { isOnWhatsapp } from "@/lib/messaging/text-message";
import { reportProblem } from "@/lib/problems/report";

const MIN_PASSWORD_LENGTH = 10;
const VIEWER_TYPES: ViewerType[] = ["starlink_client", "academy_student"];

function parseRole(value: FormDataEntryValue | null): Role {
  const role = String(value || "");
  return ROLES.includes(role as Role) ? (role as Role) : "viewer";
}

function parseViewerLink(
  formData: FormData,
  role: Role
): { viewerType: ViewerType | null; linkedId: string | null } | null {
  if (role !== "viewer") return { viewerType: null, linkedId: null };

  const viewerType = String(formData.get("viewerType") || "");
  const linkedId = String(formData.get("linkedId") || "");
  if (!VIEWER_TYPES.includes(viewerType as ViewerType) || !linkedId) return null;

  return { viewerType: viewerType as ViewerType, linkedId };
}

/** The optional mobile money, SMS and WhatsApp numbers, or an error code for the form. */
async function readOwnNumbers(formData: FormData, current?: OwnNumbers): Promise<OwnNumbers | "numbers" | "not-on-whatsapp"> {
  const parsed = parseOwnNumbers(formData);
  if (!parsed.ok) return "numbers";
  const { whatsappPhone } = parsed.numbers;
  if (whatsappPhone && whatsappPhone !== current?.whatsappPhone && (await isOnWhatsapp(whatsappPhone)) === false) {
    return "not-on-whatsapp";
  }
  return parsed.numbers;
}

/** Null when the number was left empty (the country code is prefilled). */
function readMainPhone(formData: FormData): { phone: string | null } | "phone" {
  const localNumber = String(formData.get("localNumber") || "").trim();
  if (!localNumber) return { phone: null };
  const parsed = phoneInputSchema.safeParse({ countryCode: String(formData.get("countryCode") || "").trim(), localNumber });
  return parsed.success ? { phone: composePhone(parsed.data.countryCode, parsed.data.localNumber) } : "phone";
}

export async function createUserAction(formData: FormData) {
  const session = await requireRole(["super_admin"]);

  const email = String(formData.get("email") || "").trim();
  const tempPassword = String(formData.get("tempPassword") || "");
  const role = parseRole(formData.get("role"));

  if (tempPassword.length < MIN_PASSWORD_LENGTH) {
    redirect("/admin/users/new?error=length");
  }

  const viewerLink = parseViewerLink(formData, role);
  if (!viewerLink) {
    redirect("/admin/users/new?error=viewer-link");
  }
  const mainPhone = readMainPhone(formData);
  if (mainPhone === "phone") redirect("/admin/users/new?error=phone");
  const numbers = await readOwnNumbers(formData);
  if (typeof numbers === "string") redirect(`/admin/users/new?error=${numbers}`);
  const isStudent = viewerLink.viewerType === "academy_student";

  // Students never get a hand-typed login: they're given the next
  // cpcac…@cyberpolco.com ID, the only thing the login page accepts from them.
  const loginEmail = isStudent ? await nextLoginId("ac") : email;
  // The same email may still have an account of the other kind.
  const existing = await getUserByEmail(loginEmail, sideOfRole(role));
  if (existing) {
    redirect("/admin/users/new?error=duplicate");
  }

  const passwordHash = await hashPassword(tempPassword);

  const userId = crypto.randomUUID();
  await saveUser({
    id: userId,
    email: loginEmail,
    passwordHash,
    role,
    name: String(formData.get("name") || "").trim() || null,
    mustChangePassword: true,
    createdAt: new Date().toISOString(),
    createdBy: session.userId,
    lastLoginAt: null,
    viewerType: viewerLink.viewerType,
    linkedId: viewerLink.linkedId,
    phone: mainPhone.phone,
    phoneUpdatedAt: null,
    ...numbers,
  });

  await logActivity(session, "user.created", { target: loginEmail, targetId: userId, details: roleLabel({ role, viewerType: viewerLink.viewerType }) });

  // Same first email a self-registered learner gets (login ID, temporary
  // password, proof-of-registration PDF), sent to their personal email.
  // There's no registration-fee receipt on this path, so the PDF is the
  // proof alone. The account exists either way; a failed email is logged.
  if (isStudent && viewerLink.linkedId) {
    try {
      await sendStaffCreatedStudentEmail(viewerLink.linkedId, loginEmail, tempPassword);
    } catch (err) {
      console.error(`Failed to email login details for student user ${userId}:`, err);
      await reportProblem({
        key: `login.email:${loginEmail}`,
        severity: "urgent",
        title: "Login details couldn't be emailed to a new student",
        details: `Login ID ${loginEmail}. The account exists: reset the password and pass it on by hand.`,
        link: "/admin/users",
      });
    }
  }

  revalidatePath("/admin/users");
  redirect("/admin/users");
}

async function sendStaffCreatedStudentEmail(enrollmentId: string, loginId: string, tempPassword: string) {
  const enrollment = await getAcademyEnrollmentById(enrollmentId);
  if (!enrollment) return;
  const courses = await getEnrollmentsByStudentId(enrollment.studentId);
  const [firstName] = enrollment.studentName.split(" ");
  await sendLearnerAccountEmail(
    {
      locale: "fr",
      firstName: firstName || enrollment.studentName,
      fullName: enrollment.studentName,
      email: enrollment.email,
      phone: enrollment.phone,
      studentId: enrollment.studentId,
      courseIds: courses.map((e) => e.courseId),
      registeredAt: new Date(enrollment.createdAt),
    },
    loginId,
    tempPassword,
    undefined
  );
}

export async function updateUserAction(formData: FormData) {
  const session = await requireRole(["super_admin"]);

  const id = String(formData.get("id") || "");
  const email = String(formData.get("email") || "").trim();
  const role = parseRole(formData.get("role"));
  const name = String(formData.get("name") || "").trim() || null;
  const tempPassword = String(formData.get("tempPassword") || "");

  const existingUser = await getUserById(id);
  if (!existingUser) redirect("/admin/users");

  if (existingUser.role === "super_admin" && role !== "super_admin") {
    const count = await countSuperAdmins();
    if (count <= 1) {
      redirect(`/admin/users/${id}/edit?error=last-super-admin`);
    }
  }

  const viewerLink = parseViewerLink(formData, role);
  if (!viewerLink) {
    redirect(`/admin/users/${id}/edit?error=viewer-link`);
  }

  // A student's login is their cpcac ID, so the email field is ignored for
  // them. One without such an ID yet is migrated (and emailed it) first,
  // exactly as "Assign login IDs" on the Applications page would.
  let loginEmail = email;
  if (viewerLink.viewerType === "academy_student") {
    loginEmail = isLoginId("ac", existingUser.email)
      ? existingUser.email
      : (await assignStudentLoginId({ ...existingUser, viewerType: "academy_student", linkedId: viewerLink.linkedId }))
          .loginId;
  }

  const duplicate = await getUserByEmail(loginEmail, sideOfRole(role));
  if (duplicate && duplicate.id !== id) {
    redirect(`/admin/users/${id}/edit?error=duplicate`);
  }

  let passwordHash = existingUser.passwordHash;
  let mustChangePassword = existingUser.mustChangePassword;
  if (tempPassword) {
    if (tempPassword.length < MIN_PASSWORD_LENGTH) {
      redirect(`/admin/users/${id}/edit?error=length`);
    }
    passwordHash = await hashPassword(tempPassword);
    mustChangePassword = true;
  }

  // Admin phone edit — optional (leave the number empty to not touch it) and
  // never subject to the self-service cooldown. Any actual change still bumps
  // phoneUpdatedAt, resetting that cooldown clock — see
  // lib/auth/phone-cooldown.ts.
  const mainPhone = readMainPhone(formData);
  if (mainPhone === "phone") redirect(`/admin/users/${id}/edit?error=phone`);
  const phone = mainPhone.phone ?? existingUser.phone;
  const phoneUpdatedAt = phone === existingUser.phone ? existingUser.phoneUpdatedAt : new Date().toISOString();
  const numbers = await readOwnNumbers(formData, existingUser);
  if (typeof numbers === "string") redirect(`/admin/users/${id}/edit?error=${numbers}`);

  await saveUser({
    ...existingUser,
    email: loginEmail,
    role,
    name,
    passwordHash,
    mustChangePassword,
    viewerType: viewerLink.viewerType,
    linkedId: viewerLink.linkedId,
    phone,
    phoneUpdatedAt,
    ...numbers,
  });
  if (tempPassword) await clearLoginAttempts(id);

  const about = { target: loginEmail, targetId: id };
  if (role !== existingUser.role) {
    await logActivity(session, "user.role_changed", {
      ...about,
      details: `${roleLabel(existingUser)} → ${roleLabel({ role, viewerType: viewerLink.viewerType })}`,
    });
  }
  if (tempPassword) await logActivity(session, "password.reset_by_staff", about);
  const changed = [
    loginEmail !== existingUser.email && "login",
    name !== existingUser.name && "name",
    phone !== existingUser.phone && "phone",
    OWN_NUMBER_FIELDS.some((f) => numbers[f] !== existingUser[f]) && "other numbers",
    (viewerLink.viewerType !== existingUser.viewerType || viewerLink.linkedId !== existingUser.linkedId) &&
      "linked record",
  ].filter(Boolean);
  if (changed.length) {
    await logActivity(session, "user.updated", { ...about, details: `Changed: ${changed.join(", ")}` });
  }
  revalidatePath("/admin/users");
  redirect("/admin/users");
}

export async function logoutEverywhereAction(formData: FormData) {
  const session = await requireRole(["super_admin"]);
  const id = String(formData.get("id") || "");
  const target = await getUserById(id);
  if (!target) return;
  await endUserSessions(id);
  await logActivity(session, "user.logged_out", { target: target.email, targetId: id });
  revalidatePath("/admin/users");
}

export async function deleteUserAction(formData: FormData) {
  const session = await requireRole(["super_admin"]);

  const id = String(formData.get("id") || "");
  if (id === session.userId) {
    redirect("/admin/users?error=self-delete");
  }

  const target = await getUserById(id);
  if (target?.role === "super_admin") {
    const count = await countSuperAdmins();
    if (count <= 1) {
      redirect("/admin/users?error=last-super-admin");
    }
  }

  await deleteUser(id);
  await deleteTeacherProfile(id);
  await logActivity(session, "user.deleted", { target: target?.email, targetId: id });
  revalidatePath("/admin/users");
}
