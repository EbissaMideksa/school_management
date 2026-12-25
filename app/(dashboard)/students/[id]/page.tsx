import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/session";
import { getStudentDetail } from "@/lib/services/students";
import { PromoteStudentForm } from "@/components/students/create-student-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/utils";

export default async function StudentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string; promoted?: string }>;
}) {
  const session = await requirePermission("students.view");
  const { id } = await params;
  const query = await searchParams;

  const student = await getStudentDetail(session.user.schoolId, id);
  if (!student) notFound();

  const canPromote = session.permissions.includes("students.update");
  const activeEnrollment = student.enrollments.find((enrollment) => enrollment.status === "ACTIVE");

  const [academicYears, grades, sections] = await Promise.all([
    prisma.academicYear.findMany({
      where: { schoolId: session.user.schoolId },
      orderBy: { startDate: "desc" },
    }),
    prisma.grade.findMany({
      where: { schoolId: session.user.schoolId },
      orderBy: { level: "asc" },
    }),
    prisma.section.findMany({
      where: { grade: { schoolId: session.user.schoolId } },
      include: { grade: true },
    }),
  ]);

  return (
    <div className="space-y-6">
      {query.created ? (
        <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">Student registered successfully.</p>
      ) : null}
      {query.promoted ? (
        <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">Student promoted successfully.</p>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            {student.firstName} {student.lastName}
          </h1>
          <p className="mt-1 font-mono text-sm text-slate-500">{student.studentNumber}</p>
        </div>
        <Badge variant={student.status === "ACTIVE" ? "success" : "warning"}>{student.status}</Badge>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-4 sm:grid-cols-2">
              <ProfileField label="Date of birth" value={formatDate(student.dateOfBirth)} />
              <ProfileField label="Gender" value={student.gender} />
              <ProfileField label="Email" value={student.email ?? "—"} />
              <ProfileField label="Phone" value={student.phone ?? "—"} />
              <ProfileField label="Address" value={student.address ?? "—"} />
              <ProfileField label="Registered" value={formatDate(student.createdAt)} />
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Guardians</CardTitle>
          </CardHeader>
          <CardContent>
            {student.guardians.length === 0 ? (
              <p className="text-sm text-slate-500">No guardians registered.</p>
            ) : (
              <ul className="space-y-3">
                {student.guardians.map((link) => (
                  <li key={link.guardianId} className="rounded-xl border border-slate-200 p-3">
                    <p className="font-medium text-slate-900">
                      {link.guardian.firstName} {link.guardian.lastName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {link.relation} · {link.guardian.email ?? "No email"} · {link.guardian.phone ?? "No phone"}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Academic history</CardTitle>
        </CardHeader>
        <CardContent>
          {student.enrollments.length === 0 ? (
            <p className="text-sm text-slate-500">No enrollments recorded.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-400">
                    <th className="pb-3 pr-4 font-medium">Academic year</th>
                    <th className="pb-3 pr-4 font-medium">Grade</th>
                    <th className="pb-3 pr-4 font-medium">Section</th>
                    <th className="pb-3 pr-4 font-medium">Status</th>
                    <th className="pb-3 font-medium">Enrolled</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {student.enrollments.map((enrollment) => (
                    <tr key={enrollment.id}>
                      <td className="py-3 pr-4">{enrollment.academicYear.name}</td>
                      <td className="py-3 pr-4">{enrollment.grade.name}</td>
                      <td className="py-3 pr-4">Section {enrollment.section.code}</td>
                      <td className="py-3 pr-4">
                        <Badge variant={enrollment.status === "ACTIVE" ? "success" : "neutral"}>{enrollment.status}</Badge>
                      </td>
                      <td className="py-3">{formatDate(enrollment.enrolledAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {canPromote && activeEnrollment ? (
        <PromoteStudentForm
          studentId={student.id}
          academicYears={academicYears.map((year) => ({ id: year.id, name: year.name }))}
          grades={grades.map((grade) => ({ id: grade.id, code: grade.code, name: grade.name }))}
          sections={sections.map((section) => ({ id: section.id, code: section.code, gradeId: section.gradeId }))}
        />
      ) : null}
    </div>
  );
}

function ProfileField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wider text-slate-400">{label}</dt>
      <dd className="mt-1 text-sm text-slate-800">{value}</dd>
    </div>
  );
}
