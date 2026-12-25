import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/session";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CreateTeacherForm, AssignTeacherForm } from "@/components/teachers/create-teacher-form";
import { initials } from "@/lib/utils";

export default async function TeachersPage({
  searchParams,
}: {
  searchParams: Promise<{ created?: string; assigned?: string }>;
}) {
  const session = await requirePermission("teachers.view");
  const params = await searchParams;
  const canCreate = session.permissions.includes("teachers.create");
  const canAssign = session.permissions.includes("teachers.update");

  const [teachers, subjects, grades, sections, academicYears] = await Promise.all([
    prisma.teacher.findMany({
      where: { schoolId: session.user.schoolId },
      include: {
        assignments: {
          include: { subject: true, grade: true, section: true, academicYear: true },
        },
      },
      orderBy: { employeeNumber: "asc" },
    }),
    prisma.subject.findMany({
      where: { schoolId: session.user.schoolId, isActive: true },
      orderBy: { code: "asc" },
    }),
    prisma.grade.findMany({
      where: { schoolId: session.user.schoolId },
      orderBy: { level: "asc" },
    }),
    prisma.section.findMany({
      where: { grade: { schoolId: session.user.schoolId } },
      include: { grade: true },
    }),
    prisma.academicYear.findMany({
      where: { schoolId: session.user.schoolId },
      orderBy: { startDate: "desc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      {params.created ? (
        <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">Teacher created successfully.</p>
      ) : null}
      {params.assigned ? (
        <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">Teacher assignment created successfully.</p>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">Teachers</h1>
          <p className="mt-1 text-sm text-slate-500">
            {teachers.length} {teachers.length === 1 ? "teacher" : "teachers"} in this school.
          </p>
        </div>
        <Badge variant="brand">{teachers.length} records</Badge>
      </div>

      <div className="grid gap-6 xl:grid-cols-[360px_1fr]">
        <div className="space-y-6">
          {canCreate ? <CreateTeacherForm /> : null}
          {canAssign ? (
            <AssignTeacherForm
              teachers={teachers.map((teacher) => ({
                id: teacher.id,
                name: `${teacher.firstName} ${teacher.lastName}`,
              }))}
              subjects={subjects.map((subject) => ({
                id: subject.id,
                code: subject.code,
                name: subject.name,
              }))}
              grades={grades.map((grade) => ({
                id: grade.id,
                code: grade.code,
                name: grade.name,
              }))}
              sections={sections.map((section) => ({
                id: section.id,
                code: section.code,
                gradeId: section.gradeId,
              }))}
              academicYears={academicYears.map((year) => ({ id: year.id, name: year.name }))}
            />
          ) : null}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Teacher directory</CardTitle>
            </CardHeader>
            <CardContent>
              {teachers.length === 0 ? (
                <p className="text-sm text-slate-500">No teachers registered.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-400">
                        <th className="pb-3 pr-4 font-medium">Teacher</th>
                        <th className="pb-3 pr-4 font-medium">Employee number</th>
                        <th className="pb-3 pr-4 font-medium">Qualification</th>
                        <th className="pb-3 pr-4 font-medium">Status</th>
                        <th className="pb-3 font-medium">Assignments</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {teachers.map((teacher) => (
                        <tr key={teacher.id}>
                          <td className="py-4 pr-4">
                            <div className="flex items-center gap-3">
                              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">
                                {initials(`${teacher.firstName} ${teacher.lastName}`)}
                              </div>
                              <div>
                                <p className="font-medium text-slate-900">
                                  {teacher.firstName} {teacher.lastName}
                                </p>
                                <p className="text-xs text-slate-500">{teacher.email ?? "No email"}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-4 pr-4 font-mono text-xs text-slate-600">{teacher.employeeNumber}</td>
                          <td className="py-4 pr-4 text-slate-600">{teacher.qualification ?? "—"}</td>
                          <td className="py-4 pr-4">
                            <Badge variant={teacher.status === "ACTIVE" ? "success" : "warning"}>{teacher.status}</Badge>
                          </td>
                          <td className="py-4 text-slate-600">{teacher.assignments.length}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Assignments</CardTitle>
            </CardHeader>
            <CardContent>
              {teachers.flatMap((teacher) => teacher.assignments).length === 0 ? (
                <p className="text-sm text-slate-500">No teacher assignments yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-400">
                        <th className="pb-3 pr-4 font-medium">Teacher</th>
                        <th className="pb-3 pr-4 font-medium">Subject</th>
                        <th className="pb-3 pr-4 font-medium">Grade / Section</th>
                        <th className="pb-3 pr-4 font-medium">Academic year</th>
                        <th className="pb-3 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {teachers.flatMap((teacher) =>
                        teacher.assignments.map((assignment) => (
                          <tr key={assignment.id}>
                            <td className="py-3 pr-4">{teacher.firstName} {teacher.lastName}</td>
                            <td className="py-3 pr-4">
                              {assignment.subject.code} - {assignment.subject.name}
                            </td>
                            <td className="py-3 pr-4">
                              {assignment.grade.name} / {assignment.section.code}
                            </td>
                            <td className="py-3 pr-4">{assignment.academicYear.name}</td>
                            <td className="py-3">
                              <Badge variant={assignment.status === "ACTIVE" ? "success" : "neutral"}>
                                {assignment.status}
                              </Badge>
                            </td>
                          </tr>
                        )),
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
