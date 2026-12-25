import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/session";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AssessmentForm } from "@/components/assessments/assessment-form";
import { getAssessments } from "@/lib/services/assessments";
import { formatDate } from "@/lib/utils";

type SearchParams = Promise<{
  studentId?: string;
  subjectId?: string;
  termId?: string;
  academicYearId?: string;
}>;

export default async function AssessmentsPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requirePermission("assessments.view");
  const params = await searchParams;
  const canCreate = session.permissions.includes("assessments.create");

  const [students, subjects, terms, academicYears] = await Promise.all([
    prisma.student.findMany({
      where: { schoolId: session.user.schoolId, deletedAt: null },
      select: { id: true, firstName: true, lastName: true, studentNumber: true },
      orderBy: { lastName: "asc" },
    }),
    prisma.subject.findMany({
      where: { schoolId: session.user.schoolId },
      select: { id: true, code: true, name: true },
      orderBy: { code: "asc" },
    }),
    prisma.term.findMany({
      where: { schoolId: session.user.schoolId },
      include: { academicYear: { select: { id: true, name: true } } },
      orderBy: { sequence: "asc" },
    }),
    prisma.academicYear.findMany({
      where: { schoolId: session.user.schoolId },
      orderBy: { startDate: "desc" },
    }),
  ]);

  const termOptions = terms.map((term) => ({
    id: term.id,
    name: term.name,
    academicYearId: term.academicYear.id,
  }));

  const assessments = await getAssessments(session.user.schoolId, {
    studentId: params.studentId,
    subjectId: params.subjectId,
    termId: params.termId,
    academicYearId: params.academicYearId,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">Assessments</h1>
          <p className="mt-1 text-sm text-slate-500">
            Record and manage student assessment scores by subject and term.
          </p>
        </div>
        <Badge variant="brand">{assessments.length} records</Badge>
      </div>

      <div className="grid gap-6 xl:grid-cols-[360px_1fr]">
        {canCreate ? (
          <AssessmentForm
            students={students.map((s) => ({ id: s.id, name: `${s.firstName} ${s.lastName}`, studentNumber: s.studentNumber }))}
            subjects={subjects.map((s) => ({ id: s.id, code: s.code, name: s.name }))}
            terms={termOptions}
            academicYears={academicYears.map((y) => ({ id: y.id, name: y.name }))}
          />
        ) : (
          <Card>
            <CardContent className="p-6 text-sm text-slate-500">
              You do not have permission to record assessments.
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Assessment records</CardTitle>
            <form method="GET" className="mt-3 flex flex-wrap gap-2">
              <select
                name="studentId"
                defaultValue={params.studentId ?? ""}
                className="h-9 rounded-lg border border-slate-300 px-2 text-sm"
              >
                <option value="">All students</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.firstName} {s.lastName} ({s.studentNumber})
                  </option>
                ))}
              </select>
              <select
                name="subjectId"
                defaultValue={params.subjectId ?? ""}
                className="h-9 rounded-lg border border-slate-300 px-2 text-sm"
              >
                <option value="">All subjects</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} \u2013 {s.name}
                  </option>
                ))}
              </select>
              <select
                name="termId"
                defaultValue={params.termId ?? ""}
                className="h-9 rounded-lg border border-slate-300 px-2 text-sm"
              >
                <option value="">All terms</option>
                {terms.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.academicYear.name})
                  </option>
                ))}
              </select>
              <button type="submit" className="h-9 rounded-lg bg-brand-600 px-3 text-sm font-medium text-white">
                Filter
              </button>
            </form>
          </CardHeader>
          <CardContent>
            {assessments.length === 0 ? (
              <p className="text-sm text-slate-500">No assessment records found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-400">
                      <th className="pb-3 pr-4 font-medium">Student</th>
                      <th className="pb-3 pr-4 font-medium">Subject</th>
                      <th className="pb-3 pr-4 font-medium">Term / Year</th>
                      <th className="pb-3 pr-4 font-medium">Score</th>
                      <th className="pb-3 pr-4 font-medium">Grade</th>
                      <th className="pb-3 font-medium">Assessed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {assessments.map((a) => {
                      const percentage = ((a.score / a.maxScore) * 100).toFixed(0);
                      return (
                        <tr key={a.id}>
                          <td className="py-4 pr-4">
                            <div className="flex items-center gap-3">
                              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">
                                {a.studentName.split(" ").map((n) => n[0]).join("")}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate font-medium text-slate-900">{a.studentName}</p>
                                <p className="truncate text-xs text-slate-500">{a.studentNumber}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-4 pr-4 text-slate-600">
                            {a.subjectCode} \u2013 {a.subjectName}
                          </td>
                          <td className="py-4 pr-4 text-slate-600">
                            {a.termName} ({a.academicYearName})
                          </td>
                          <td className="py-4 pr-4 font-mono text-sm text-slate-600">
                            {a.score} / {a.maxScore}
                          </td>
                          <td className="py-4 pr-4">
                            {a.letterGrade ? (
                              <Badge variant="neutral">{a.letterGrade}</Badge>
                            ) : (
                              <span className="text-xs text-slate-400">{percentage}%</span>
                            )}
                          </td>
                          <td className="py-4">
                            <p className="text-sm text-slate-600">{formatDate(a.assessedAt)}</p>
                            <p className="text-xs text-slate-400">
                              {a.assessedByName ?? "System"}
                            </p>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
