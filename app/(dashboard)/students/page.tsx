import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/session";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CreateStudentForm } from "@/components/students/create-student-form";
import { initials } from "@/lib/utils";

type SearchParams = Promise<{ q?: string; status?: string; yearId?: string }>;

export default async function StudentsPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requirePermission("students.view");
  const params = await searchParams;
  const canCreate = session.permissions.includes("students.create");

  const where = {
    schoolId: session.user.schoolId,
    deletedAt: null,
    ...(params.status && ["ACTIVE", "INACTIVE", "GRADUATED", "WITHDRAWN"].includes(params.status)
      ? { status: params.status as "ACTIVE" | "INACTIVE" | "GRADUATED" | "WITHDRAWN" }
      : {}),
    ...(params.q
      ? {
          OR: [
            { firstName: { contains: params.q, mode: "insensitive" as const } },
            { lastName: { contains: params.q, mode: "insensitive" as const } },
            { studentNumber: { contains: params.q, mode: "insensitive" as const } },
            { email: { contains: params.q, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [students, academicYears, grades, sections] = await Promise.all([
    prisma.student.findMany({
      where,
      include: {
        enrollments: {
          where: { status: "ACTIVE" },
          take: 1,
          orderBy: { enrolledAt: "desc" },
          include: { academicYear: true, grade: true, section: true },
        },
      },
      orderBy: { lastName: "asc" },
    }),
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

  // Group students by their class (grade + section)
  const grouped = new Map<string, { gradeName: string; sectionCode: string; academicYear: string; students: typeof students }>();
  const ungrouped: typeof students = [];

  for (const student of students) {
    const enrollment = student.enrollments[0];
    if (enrollment) {
      const key = `${enrollment.grade.id}-${enrollment.section.id}`;
      if (!grouped.has(key)) {
        grouped.set(key, {
          gradeName: enrollment.grade.name,
          sectionCode: enrollment.section.code,
          academicYear: enrollment.academicYear.name,
          students: [],
        });
      }
      grouped.get(key)!.students.push(student);
    } else {
      ungrouped.push(student);
    }
  }

  // Sort groups by grade level then section code
  const sortedGroups = Array.from(grouped.entries()).sort((a, b) => {
    const gradeA = a[1].gradeName;
    const gradeB = b[1].gradeName;
    if (gradeA !== gradeB) return gradeA.localeCompare(gradeB, undefined, { numeric: true });
    return a[1].sectionCode.localeCompare(b[1].sectionCode);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">Students</h1>
          <p className="mt-1 text-sm text-slate-500">
            {students.length} {students.length === 1 ? "student" : "students"} found, grouped by class.
          </p>
        </div>
        <Badge variant="brand">{students.length} records</Badge>
      </div>

      <div className="grid gap-6 xl:grid-cols-[360px_1fr]">
        {canCreate ? (
          <CreateStudentForm
            academicYears={academicYears.map((year) => ({ id: year.id, name: year.name }))}
            grades={grades.map((grade) => ({ id: grade.id, code: grade.code, name: grade.name }))}
            sections={sections.map((section) => ({
              id: section.id,
              code: section.code,
              gradeId: section.gradeId,
            }))}
          />
        ) : null}

        <div className="space-y-6">
          {sortedGroups.length === 0 && ungrouped.length === 0 ? (
            <Card>
              <CardContent className="p-6">
                <p className="text-sm text-slate-500">No students found.</p>
              </CardContent>
            </Card>
          ) : null}

          {sortedGroups.map(([key, group]) => (
            <Card key={key}>
              <CardHeader>
                <CardTitle>
                  {group.gradeName} — Section {group.sectionCode}
                </CardTitle>
                <p className="text-sm text-slate-500">
                  {group.students.length} {group.students.length === 1 ? "student" : "students"} · {group.academicYear}
                </p>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-400">
                        <th className="pb-3 pr-4 font-medium">Student</th>
                        <th className="pb-3 pr-4 font-medium">Student number</th>
                        <th className="pb-3 pr-4 font-medium">Status</th>
                        <th className="pb-3 font-medium">Profile</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {group.students.map((student) => (
                        <tr key={student.id}>
                          <td className="py-3 pr-4">
                            <div className="flex items-center gap-3">
                              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">
                                {initials(`${student.firstName} ${student.lastName}`)}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate font-medium text-slate-900">
                                  {student.firstName} {student.lastName}
                                </p>
                                <p className="truncate text-xs text-slate-500">{student.email ?? "No email"}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 pr-4 font-mono text-xs text-slate-600">{student.studentNumber}</td>
                          <td className="py-3 pr-4">
                            <Badge variant={student.status === "ACTIVE" ? "success" : "warning"}>{student.status}</Badge>
                          </td>
                          <td className="py-3">
                            <Link
                              href={`/students/${student.id}`}
                              className="text-sm font-medium text-brand-700 hover:text-brand-800"
                            >
                              View
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          ))}

          {ungrouped.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Students without active enrollment</CardTitle>
                <p className="text-sm text-slate-500">
                  {ungrouped.length} {ungrouped.length === 1 ? "student" : "students"}
                </p>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-400">
                        <th className="pb-3 pr-4 font-medium">Student</th>
                        <th className="pb-3 pr-4 font-medium">Student number</th>
                        <th className="pb-3 pr-4 font-medium">Status</th>
                        <th className="pb-3 font-medium">Profile</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {ungrouped.map((student) => (
                        <tr key={student.id}>
                          <td className="py-3 pr-4">
                            <div className="flex items-center gap-3">
                              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">
                                {initials(`${student.firstName} ${student.lastName}`)}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate font-medium text-slate-900">
                                  {student.firstName} {student.lastName}
                                </p>
                                <p className="truncate text-xs text-slate-500">{student.email ?? "No email"}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 pr-4 font-mono text-xs text-slate-600">{student.studentNumber}</td>
                          <td className="py-3 pr-4">
                            <Badge variant={student.status === "ACTIVE" ? "success" : "warning"}>{student.status}</Badge>
                          </td>
                          <td className="py-3">
                            <Link
                              href={`/students/${student.id}`}
                              className="text-sm font-medium text-brand-700 hover:text-brand-800"
                            >
                              View
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
