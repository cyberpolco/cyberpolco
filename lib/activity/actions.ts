/** Everything the activity log records, with the label super admins see. */
export const ACTIVITY_LABELS = {
  "login.success": "Logged in",
  "login.failed": "Failed login",
  "login.locked": "Login blocked (too many attempts)",
  "password.changed": "Changed own password",
  "password.reset_requested": "Asked for a password reset link",
  "password.reset": "Reset password with emailed link",
  "password.reset_by_staff": "Reset someone's password",
  "user.created": "Created a user",
  "user.updated": "Edited a user",
  "user.role_changed": "Changed a role",
  "user.logged_out": "Logged someone out everywhere",
  "user.deleted": "Deleted a user",
  "payment.fee_marked_paid": "Marked a course fee paid",
  "payment.reconciled": "Settled a mobile money payment by hand",
  "invoice.marked_paid": "Marked an invoice paid",
  "invoice.voided": "Voided an invoice",
  "application.approved": "Approved an Academy application",
  "application.rejected": "Rejected an Academy application",
  "certificate.issued": "Issued a certificate",
  "certificate.revoked": "Cancelled a certificate",
  "certificate.settings_changed": "Changed the certificate details",
  "change.approved": "Approved a pending change",
  "change.rejected": "Rejected a pending change",
  "teacher.courses_set": "Changed the courses a teacher can open",
  "teacher.details_set": "Changed a teacher's name, phone or qualifications",
  "teacher.profile_updated": "Updated their teacher profile",
  "student.teacher_set": "Assigned a student to a teacher",
  "student.deleted": "Deleted a student enrollment",
  "course.deleted": "Deleted a course",
  "starlink_client.deleted": "Deleted a Starlink client",
  "job_application.deleted": "Deleted a job application",
  "job.deleted": "Deleted a job",
  "inquiry.deleted": "Deleted an inquiry",
  "article.deleted": "Deleted an article",
  "subscriber.deleted": "Deleted an article subscriber",
  "service.deleted": "Deleted a service",
  "team_member.deleted": "Deleted a team member",
  "achievement.deleted": "Deleted an achievement",
  "client_logo.deleted": "Deleted a client logo",
  "problem.resolved": "Marked a problem as resolved",
} as const;

export type ActivityAction = keyof typeof ACTIVITY_LABELS;

export function isActivityAction(value: string): value is ActivityAction {
  return Object.hasOwn(ACTIVITY_LABELS, value);
}
