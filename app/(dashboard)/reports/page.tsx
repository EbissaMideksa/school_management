import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/session";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getDashboardStats, getFeeCollectionSummary } from "@/lib/services/reports";
import { formatDate } from "@/lib/utils";

export default async function ReportsPage() {
  const session = await requirePermission("reports.view");

  const [stats, feeSummary, recentStudents, recentAssessments] = await Promise.all([
    getDashboardStats(session.user.schoolId),
    getFeeCollectionSummary(session.user.schoolId),
    prisma.student.findMany({
      where: { schoolId: session.user.schoolId, deletedAt: null },
      select: { id: true, firstName: true, lastName: true, studentNumber: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.studentAssessment.findMany({
      where: { schoolId: session.user.schoolId },
      include: {
        student: { select: { firstName: true, lastName: true } },
        subject: { select: { code: true } },
      },
      orderBy: { assessedAt: "desc" },
      take: 5,
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">Reports & Analytics</h1>
        <p className="mt-1 text-sm text-slate-500">
          School-wide overview and key metrics.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-sm font-medium text-slate-500">Students</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{stats.totalStudents}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm font-medium text-slate-500">Teachers</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{stats.totalTeachers}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm font-medium text-slate-500">Classes</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{stats.totalClasses}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm font-medium text-slate-500">Subjects</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{stats.totalSubjects}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm font-medium text-slate-500">Assessments</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{stats.totalAssessments}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm font-medium text-slate-500">Attendance Records</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{stats.totalAttendanceRecords}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm font-medium text-slate-500">Invoices</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{stats.totalInvoices}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm font-medium text-slate-500">Payments</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{stats.totalPayments}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Fee Collection Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Total Invoiced</span>
              <span className="font-medium text-slate-900">{feeSummary.totalInvoiced.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Total Paid</span>
              <span className="font-medium text-emerald-700">{feeSummary.totalPaid.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Outstanding</span>
              <span className="font-medium text-rose-700">{feeSummary.outstanding.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Invoices</span>
              <span className="font-medium text-slate-900">{feeSummary.invoiceCount}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Paid</span>
              <span className="font-medium text-slate-900">{feeSummary.paidCount}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Partial</span>
              <span className="font-medium text-slate-900">{feeSummary.partialCount}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Overdue</span>
              <span className="font-medium text-slate-900">{feeSummary.overdueCount}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Students</CardTitle>
          </CardHeader>
          <CardContent>
            {recentStudents.length === 0 ? (
              <p className="text-sm text-slate-500">No students yet.</p>
            ) : (
              <ul className="space-y-2">
                {recentStudents.map((s) => (
                  <li key={s.id} className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-900">{s.firstName} {s.lastName}</span>
                    <span className="text-xs text-slate-500">{s.studentNumber}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Assessments</CardTitle>
        </CardHeader>
        <CardContent>
          {recentAssessments.length === 0 ? (
            <p className="text-sm text-slate-500">No assessments recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-400">
                    <th className="pb-3 pr-4 font-medium">Student</th>
                    <th className="pb-3 pr-4 font-medium">Subject</th>
                    <th className="pb-3 pr-4 font-medium">Score</th>
                    <th className="pb-3 font-medium">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentAssessments.map((a) => (
                    <tr key={a.id}>
                      <td className="py-3 pr-4 font-medium text-slate-900">
                        {a.student.firstName} {a.student.lastName}
                      </td>
                      <td className="py-3 pr-4 text-slate-600">{a.subject.code}</td>
                      <td className="py-3 pr-4 text-slate-600">
                        {a.score.toNumber()} / {a.maxScore.toNumber()}
                      </td>
                      <td className="py-3 text-slate-500 text-xs">{formatDate(a.assessedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
