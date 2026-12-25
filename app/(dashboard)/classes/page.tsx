import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/session";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AcademicYearForm, GradeForm, SectionForm, SubjectForm } from "@/components/classes/class-forms";

export default async function ClassesPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const session = await requirePermission("classes.view");
  const canManage = session.permissions.includes("classes.manage");
  const params = await searchParams;

  const [academicYears, grades, subjects] = await Promise.all([
    prisma.academicYear.findMany({
      where: { schoolId: session.user.schoolId },
      orderBy: { startDate: "desc" },
    }),
    prisma.grade.findMany({
      where: { schoolId: session.user.schoolId },
      include: {
        sections: {
          include: {
            _count: { select: { enrollments: { where: { status: "ACTIVE" } } } },
          },
        },
        gradeSubjects: { include: { subject: true } },
      },
      orderBy: { level: "asc" },
    }),
    prisma.subject.findMany({
      where: { schoolId: session.user.schoolId },
      orderBy: { code: "asc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      {params.saved ? (
        <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">Classes updated successfully.</p>
      ) : null}

      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">Classes</h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage academic years, grades, sections, subjects and teacher allocations.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[360px_1fr]">
        <div className="space-y-6">
          {canManage ? (
            <>
              <AcademicYearForm />
              <GradeForm />
              <SectionForm grades={grades.map((grade) => ({ id: grade.id, code: grade.code, name: grade.name }))} />
              <SubjectForm />
            </>
          ) : (
            <Card>
              <CardContent className="p-6 text-sm text-slate-500">
                You have read-only access to academic structure.
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Academic years</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {academicYears.map((year) => (
                  <Badge key={year.id} variant={year.current ? "brand" : "neutral"}>
                    {year.name} {year.current ? "(current)" : ""}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Grades and sections</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {grades.map((grade) => (
                <div key={grade.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex items-center justify-between">
                    <p className="font-medium text-slate-900">{grade.name}</p>
                    <Badge variant="neutral">{grade.sections.length} sections</Badge>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {grade.sections.map((section) => (
                      <span
                        key={section.id}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs text-slate-700"
                      >
                        Section {section.code} · {section._count.enrollments}
                        {section.capacity ? `/${section.capacity}` : ""} students
                      </span>
                    ))}
                  </div>
                  {grade.gradeSubjects.length > 0 ? (
                    <p className="mt-3 text-xs text-slate-500">
                      Subjects: {grade.gradeSubjects.map((item) => item.subject.code).join(", ")}
                    </p>
                  ) : null}
                </div>
              ))}
              {grades.length === 0 ? <p className="text-sm text-slate-500">No grades configured.</p> : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Subjects</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {subjects.map((subject) => (
                  <Badge key={subject.id} variant={subject.isActive ? "info" : "neutral"}>
                    {subject.code} - {subject.name}
                  </Badge>
                ))}
                {subjects.length === 0 ? <p className="text-sm text-slate-500">No subjects configured.</p> : null}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
