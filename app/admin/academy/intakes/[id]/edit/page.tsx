import { notFound } from "next/navigation";
import BackLink from "@/app/admin/_components/BackLink";
import { requireRole } from "@/lib/auth/rbac";
import { getAcademyCourseById } from "@/lib/db/academy";
import { getIntakeById } from "@/lib/db/intakes";
import IntakeEditor from "../../_components/IntakeEditor";

export default async function EditIntakePage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole(["super_admin"]);
  const { id } = await params;
  const intake = await getIntakeById(id);
  const course = intake && (await getAcademyCourseById(intake.courseId));
  if (!intake || !course) notFound();

  return (
    <div className="max-w-2xl">
      <BackLink href="/admin/academy/intakes" label="Back to Intakes" />
      <h1 className="mt-4 text-2xl font-bold text-brand-dark dark:text-white">Edit intake</h1>
      <IntakeEditor course={course} intake={intake} />
    </div>
  );
}
