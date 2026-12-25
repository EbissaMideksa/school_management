import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/session";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AttendanceForm } from "@/components/attendance/attendance-form";
import { getAttendance } from "@/lib/services/attendance";
import { formatDate } from "@/lib/utils";

type SearchParams = Promise<{
  studentId?: string;
  sectionId?: string;
  status?: string;
  academicYearId?: string;
}>;

export default async function AttendancePage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requirePermission("attendance.view");
  const params = await searchParams;
  const canCreate = session.permissions.includes("attendance.create");

  const [students, sections, terms, academicYears, grades] = await Promise.all([
    prisma.student.findMany({
      where: { schoolId: session.user.schoolId, deletedAt: null },
      select: { id: true, firstName: true, lastName: true, studentNumber: true },
      orderBy: { lastName: "asc" },
    }),
    prisma.section.findMany({
      where: { grade: { schoolId: session.user.schoolId } },
      include: { grade: true },
      orderBy: { grade: { level: "asc" } },
    }),
    prisma.term.findMany({
      where: { schoolId: session.user.schoolId },
      orderBy: { sequence: "asc" },
    }),
    prisma.academicYear.findMany({
      where: { schoolId: session.user.schoolId },
      orderBy: { startDate: "desc" },
    }),
    prisma.grade.findMany({
      where: { schoolId: session.user.schoolId },
      orderBy: { level: "asc" },
    }),
  ]);

  const termOptions = terms.map((t) => ({
    id: t.id,
    name: t.name,
    academicYearId: t.academicYearId,
  }));

  const records = await getAttendance(session.user.schoolId, {
    studentId: params.studentId,
    sectionId: params.sectionId,
    status: params.status,
    academicYearId: params.academicYearId,
  });

  const statusVariant = (status: string) => {
    switch (status) {
      case "PRESENT": return "success";
      case "ABSENT": return "danger";
      case "LATE": return "warning";
      case "EXCUSED": return "info";
      default: return "neutral";
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">Attendance</h1>
          <p className="mt-1 text-sm text-slate-500">
            Record and review student attendance by date and class.
          </p>
        </div>
        <Badge variant="brand">{records.length} records</Badge>
      </div>

      <div className="grid gap-6 xl:grid-cols-[360px_1fr]">
        {canCreate ? (
          <AttendanceForm
            students={students.map((s) => ({ id: s.id, name: `${s.firstName} ${s.lastName}`, studentNumber: s.studentNumber }))}
            sections={sections.map((s) => ({ id: s.id, code: s.code, gradeId: s.gradeId }))}
            terms={termOptions}
            academicYears={academicYears.map((y) => ({ id: y.id, name: y.name }))}
            grades={grades.map((g) => ({ id: g.id, code: g.code, name: g.name }))}
          />
        ) : (
          <Card>
            <CardContent className="p-6 text-sm text-slate-500">
              You do not have permission to record attendance.
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Attendance records</CardTitle>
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
                name="sectionId"
                defaultValue={params.sectionId ?? ""}
                className="h-9 rounded-lg border border-slate-300 px-2 text-sm"
              >
                <option value="">All sections</option>
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.grade.name} \u2013 {s.code}
                  </option>
                ))}
              </select>
              <select
                name="status"
                defaultValue={params.status ?? ""}
                className="h-9 rounded-lg border border-slate-300 px-2 text-sm"
              >
                <option value="">All statuses</option>
                <option value="PRESENT">Present</option>
                <option value="ABSENT">Absent</option>
                <option value="LATE">Late</option>
                <option value="EXCUSED">Excused</option>
              </select>
              <button type="submit" className="h-9 rounded-lg bg-brand-600 px-3 text-sm font-medium text-white">
                Filter
              </button>
            </form>
          </CardHeader>
          <CardContent>
            {records.length === 0 ? (
              <p className="text-sm text-slate-500">No attendance records found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-400">
                      <th className="pb-3 pr-4 font-medium">Student</th>
                      <th className="pb-3 pr-4 font-medium">Class</th>
                      <th className="pb-3 pr-4 font-medium">Date</th>
                      <th className="pb-3 pr-4 font-medium">Status</th>
                      <th className="pb-3 font-medium">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {records.map((r) => (
                      <tr key={r.id}>
                        <td className="py-4 pr-4">
                          <div className="flex items-center gap-3">
                            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">
                              {r.studentName.split(" ").map((n) => n[0]).join("")}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-medium text-slate-900">{r.studentName}</p>
                              <p className="truncate text-xs text-slate-500">{r.studentNumber}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 pr-4 text-slate-600">
                          {r.sectionCode ? `Section ${r.sectionCode}` : "\u2014"}
                        </td>
                        <td className="py-4 pr-4 text-slate-600">
                          {formatDate(r.date)}
                        </td>
                        <td className="py-4 pr-4">
                          <Badge variant={statusVariant(r.status) as "neutral" | "success" | "warning" | "danger" | "info" | "brand"}>{r.status}</Badge>
                        </td>
                        <td className="py-4 text-slate-500 text-xs">
                          {r.notes ?? "\u2014"}
                        </td>
                      </tr>
                    ))}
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
