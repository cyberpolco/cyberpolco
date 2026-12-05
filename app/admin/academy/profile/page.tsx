import { redirect } from "next/navigation";
import { IdCard, Mail, Phone, User, KeyRound } from "lucide-react";
import { getSession } from "@/lib/auth/rbac";
import { getAcademyEnrollmentById } from "@/lib/db/academy";
import { getUserById } from "@/lib/db/users";

export default async function MyInformationPage() {
  const session = await getSession();
  if (session?.role !== "viewer" || session.viewerType !== "academy_student") redirect("/admin/dashboard");

  const [enrollment, user] = await Promise.all([
    session.linkedId ? getAcademyEnrollmentById(session.linkedId) : Promise.resolve(undefined),
    getUserById(session.userId),
  ]);
  const initials = (enrollment?.studentName ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="text-2xl font-bold text-brand-dark dark:text-white">Profile</h1>

      {enrollment ? (
        <>
          <div className="mt-5 flex items-center gap-4">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-brand-blue text-xl font-bold text-white">
              {initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-lg font-semibold text-brand-dark dark:text-white">{enrollment.studentName}</p>
              <p className="text-sm text-brand-gray dark:text-white/60">Student · {enrollment.studentId}</p>
            </div>
          </div>

          <dl className="mt-6 divide-y divide-black/5 overflow-hidden rounded-2xl border border-black/5 bg-white dark:divide-white/10 dark:border-white/10 dark:bg-brand-dark-2">
            {user && <Row icon={<KeyRound size={16} />} label="Login ID" value={user.email} />}
            <Row icon={<IdCard size={16} />} label="Student ID" value={enrollment.studentId} />
            <Row icon={<User size={16} />} label="Name" value={enrollment.studentName} />
            <Row icon={<Mail size={16} />} label="Personal email" value={enrollment.email} />
            <Row icon={<Phone size={16} />} label="Phone" value={enrollment.phone} />
          </dl>
          <p className="mt-2 px-1 text-xs text-brand-gray dark:text-white/60">
            To change these details, contact your administrator.
          </p>
        </>
      ) : (
        <p className="mt-6 rounded-2xl border border-dashed border-black/15 p-6 text-sm text-brand-gray dark:border-white/15 dark:text-white/60">
          Your account isn&apos;t linked to an Academy enrollment yet. Contact your administrator.
        </p>
      )}
    </div>
  );
}

// Label above value, so long emails wrap instead of overflowing on phones.
function Row({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3 px-4 py-3">
      <span className="mt-0.5 text-brand-blue">{icon}</span>
      <div className="min-w-0">
        <dt className="text-xs text-brand-gray dark:text-white/60">{label}</dt>
        <dd className="break-words font-medium text-brand-dark dark:text-white">{value}</dd>
      </div>
    </div>
  );
}
