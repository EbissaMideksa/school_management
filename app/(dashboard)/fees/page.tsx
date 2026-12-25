import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/session";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FeeStructureForm, CreateInvoiceForm, RecordPaymentForm } from "@/components/fees/fee-forms";
import { getFeeStructures, getInvoices } from "@/lib/services/fees";
import { formatDate } from "@/lib/utils";

type SearchParams = Promise<{
  studentId?: string;
  status?: string;
  academicYearId?: string;
}>;

export default async function FeesPage({ searchParams }: { searchParams: SearchParams }) {
  const session = await requirePermission("fees.view");
  const params = await searchParams;
  const canManage = session.permissions.includes("fees.manage");
  const canInvoice = session.permissions.includes("fees.invoice");
  const canPayment = session.permissions.includes("fees.payment");

  const [students, feeStructures, academicYears, terms, grades, invoices] = await Promise.all([
    prisma.student.findMany({
      where: { schoolId: session.user.schoolId, deletedAt: null },
      select: { id: true, firstName: true, lastName: true, studentNumber: true },
      orderBy: { lastName: "asc" },
    }),
    getFeeStructures(session.user.schoolId, {}),
    prisma.academicYear.findMany({
      where: { schoolId: session.user.schoolId },
      orderBy: { startDate: "desc" },
    }),
    prisma.term.findMany({
      where: { schoolId: session.user.schoolId },
      orderBy: { sequence: "asc" },
    }),
    prisma.grade.findMany({
      where: { schoolId: session.user.schoolId },
      orderBy: { level: "asc" },
    }),
    getInvoices(session.user.schoolId, {
      studentId: params.studentId,
      status: params.status,
      academicYearId: params.academicYearId,
    }),
  ]);

  const termOptions = terms.map((t) => ({
    id: t.id,
    name: t.name,
    academicYearId: t.academicYearId,
  }));

  const invoiceOptions = invoices.map((inv) => ({
    id: inv.id,
    label: `${inv.studentName} - ${inv.feeStructureName} (${inv.totalAmount})`,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">Fees</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage fee structures, invoices, and payments.
          </p>
        </div>
        <Badge variant="brand">{invoices.length} invoices</Badge>
      </div>

      <div className="grid gap-6 xl:grid-cols-[360px_1fr]">
        <div className="space-y-6">
          {canManage ? (
            <FeeStructureForm
              grades={grades.map((g) => ({ id: g.id, code: g.code, name: g.name }))}
              academicYears={academicYears.map((y) => ({ id: y.id, name: y.name }))}
              terms={termOptions}
            />
          ) : null}
          {canInvoice ? (
            <CreateInvoiceForm
              students={students.map((s) => ({ id: s.id, name: `${s.firstName} ${s.lastName}`, studentNumber: s.studentNumber }))}
              feeStructures={feeStructures.map((fs) => ({ id: fs.id, name: fs.name, amount: fs.amount }))}
              academicYears={academicYears.map((y) => ({ id: y.id, name: y.name }))}
              terms={termOptions}
            />
          ) : null}
          {canPayment ? (
            <RecordPaymentForm invoices={invoiceOptions} />
          ) : null}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Fee structures</CardTitle>
            </CardHeader>
            <CardContent>
              {feeStructures.length === 0 ? (
                <p className="text-sm text-slate-500">No fee structures configured.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[600px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-400">
                        <th className="pb-3 pr-4 font-medium">Name</th>
                        <th className="pb-3 pr-4 font-medium">Amount</th>
                        <th className="pb-3 pr-4 font-medium">Grade</th>
                        <th className="pb-3 pr-4 font-medium">Year</th>
                        <th className="pb-3 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {feeStructures.map((fs) => (
                        <tr key={fs.id}>
                          <td className="py-3 pr-4 font-medium text-slate-900">{fs.name}</td>
                          <td className="py-3 pr-4 text-slate-600">{fs.amount}</td>
                          <td className="py-3 pr-4 text-slate-600">{fs.gradeCode ?? "All"}</td>
                          <td className="py-3 pr-4 text-slate-600">{fs.academicYearName}</td>
                          <td className="py-3">
                            <Badge variant={fs.isActive ? "success" : "neutral"}>{fs.isActive ? "Active" : "Inactive"}</Badge>
                          </td>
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
              <CardTitle>Invoices</CardTitle>
              <form method="GET" className="mt-3 flex flex-wrap gap-2">
                <select name="studentId" defaultValue={params.studentId ?? ""} className="h-9 rounded-lg border border-slate-300 px-2 text-sm">
                  <option value="">All students</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>{s.firstName} {s.lastName} ({s.studentNumber})</option>
                  ))}
                </select>
                <select name="status" defaultValue={params.status ?? ""} className="h-9 rounded-lg border border-slate-300 px-2 text-sm">
                  <option value="">All statuses</option>
                  <option value="DRAFT">Draft</option>
                  <option value="ISSUED">Issued</option>
                  <option value="PARTIAL">Partial</option>
                  <option value="PAID">Paid</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
                <button type="submit" className="h-9 rounded-lg bg-brand-600 px-3 text-sm font-medium text-white">Filter</button>
              </form>
            </CardHeader>
            <CardContent>
              {invoices.length === 0 ? (
                <p className="text-sm text-slate-500">No invoices found.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-400">
                        <th className="pb-3 pr-4 font-medium">Student</th>
                        <th className="pb-3 pr-4 font-medium">Fee</th>
                        <th className="pb-3 pr-4 font-medium">Total</th>
                        <th className="pb-3 pr-4 font-medium">Paid</th>
                        <th className="pb-3 pr-4 font-medium">Status</th>
                        <th className="pb-3 font-medium">Due</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {invoices.map((inv) => (
                        <tr key={inv.id}>
                          <td className="py-3 pr-4">
                            <p className="font-medium text-slate-900">{inv.studentName}</p>
                            <p className="text-xs text-slate-500">{inv.studentNumber}</p>
                          </td>
                          <td className="py-3 pr-4 text-slate-600">{inv.feeStructureName}</td>
                          <td className="py-3 pr-4 text-slate-600">{inv.totalAmount}</td>
                          <td className="py-3 pr-4 text-slate-600">{inv.paidAmount}</td>
                          <td className="py-3 pr-4">
                            <Badge variant={
                              inv.status === "PAID" ? "success" :
                              inv.status === "PARTIAL" ? "warning" :
                              inv.status === "CANCELLED" ? "danger" :
                              "neutral"
                            }>{inv.status}</Badge>
                          </td>
                          <td className="py-3 text-slate-500 text-xs">
                            {inv.dueDate ? formatDate(inv.dueDate) : "\u2014"}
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
    </div>
  );
}
