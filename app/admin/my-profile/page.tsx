import { KeyRound, Phone } from "lucide-react";
import { leaveEndedSession, requireRole } from "@/lib/auth/rbac";
import { getUserById } from "@/lib/db/users";
import { canUpdatePhone, nextPhoneUpdateDate } from "@/lib/auth/phone-cooldown";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { formatDate } from "@/lib/utils/date-format";
import MyNumbers from "@/app/admin/_components/MyNumbers";
import WhatsappCard from "@/app/admin/_components/WhatsappCard";
import { ProfileHeader, ProfileRow, ProfileRows } from "@/app/admin/academy/_components/ProfileParts";
import UpdatePhoneForm from "./_components/UpdatePhoneForm";

// Teachers have their own page (/admin/academy/my-profile); super admins use
// their page under Users.
export default async function MyProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const session = await requireRole(["technician", "hr_recruiter", "content_editor"]);
  const { error, success } = await searchParams;

  const user = await getUserById(session.userId);
  if (!user) return leaveEndedSession();
  const editable = canUpdatePhone(user.phoneUpdatedAt, new Date());
  const unlockDate = editable ? null : nextPhoneUpdateDate(user.phoneUpdatedAt);

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-2xl font-bold text-brand-dark dark:text-white">My Profile</h1>
      <ProfileHeader name={user.name || user.email} line={`${ROLE_LABELS[user.role]} · Cyber PolCo`} />

      <ProfileRows className="mt-6">
        <ProfileRow icon={<KeyRound size={16} />} label="Sign-in email" value={user.email} />
        <ProfileRow icon={<Phone size={16} />} label="Phone number" value={user.phone ?? "Not set yet"} />
      </ProfileRows>
      <MyNumbers />
      <WhatsappCard />

      <h2 className="mt-8 text-lg font-semibold text-brand-dark dark:text-white">Change my phone number</h2>
      {editable ? (
        <UpdatePhoneForm error={error} success={success} />
      ) : (
        <>
          {success && <p className="mt-2 text-sm text-emerald-600">Phone number updated.</p>}
          <p className="mt-4 rounded-2xl border border-dashed border-black/15 dark:border-white/15 p-6 text-sm text-brand-gray dark:text-white/60">
            You can update your phone number again on {unlockDate ? formatDate(unlockDate) : ""}.
          </p>
        </>
      )}
    </div>
  );
}
