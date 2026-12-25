"use client";

import { useActionState, useState } from "react";
import {
  createFeeStructureAction,
  createInvoiceAction,
  recordPaymentAction,
} from "@/app/(dashboard)/fees/actions";
import { type ActionState } from "@/lib/form-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type GradeOption = { id: string; code: string; name: string };
type AcademicYearOption = { id: string; name: string };
type TermOption = { id: string; name: string; academicYearId: string };
type StudentOption = { id: string; name: string; studentNumber: string };
type FeeStructureOption = { id: string; name: string; amount: number };
type InvoiceOption = { id: string; label: string };

const initialState: ActionState = { ok: false, message: "" };

export function FeeStructureForm({
  grades,
  academicYears,
  terms,
}: {
  grades: GradeOption[];
  academicYears: AcademicYearOption[];
  terms: TermOption[];
}) {
  const [state, formAction, pending] = useActionState(createFeeStructureAction, initialState);
  const [gradeId, setGradeId] = useState("");

  return (
    <Card>
      <CardHeader>
        <CardTitle>Create fee structure</CardTitle>
        <p className="text-sm text-slate-500">Define a fee type and amount for a grade and academic year.</p>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-4">
          <input name="name" required placeholder="Fee name, e.g. Tuition" className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm" />
          <textarea name="description" placeholder="Description (optional)" className="min-h-16 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <input name="amount" type="number" min="0" step="0.01" required placeholder="Amount" className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm" />
          <select name="gradeId" value={gradeId} onChange={(e) => setGradeId(e.target.value)} className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm">
            <option value="">All grades</option>
            {grades.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>
          <select name="academicYearId" required className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm">
            <option value="">Academic year</option>
            {academicYears.map((y) => (
              <option key={y.id} value={y.id}>{y.name}</option>
            ))}
          </select>
          <select name="termId" className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm">
            <option value="">All terms</option>
            {terms.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" name="isRecurring" className="h-4 w-4 rounded border-slate-300 text-brand-600" />
            Recurring fee
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" name="isActive" defaultChecked className="h-4 w-4 rounded border-slate-300 text-brand-600" />
            Active
          </label>
          {state.message ? (
            <p className={`rounded-xl px-3 py-2 text-sm ${state.ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>{state.message}</p>
          ) : null}
          <Button type="submit" disabled={pending} className="w-full">{pending ? "Saving..." : "Create fee structure"}</Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function CreateInvoiceForm({
  students,
  feeStructures,
  academicYears,
  terms,
}: {
  students: StudentOption[];
  feeStructures: FeeStructureOption[];
  academicYears: AcademicYearOption[];
  terms: TermOption[];
}) {
  const [state, formAction, pending] = useActionState(createInvoiceAction, initialState);
  const [studentId, setStudentId] = useState(students[0]?.id ?? "");
  const [feeStructureId, setFeeStructureId] = useState(feeStructures[0]?.id ?? "");

  return (
    <Card>
      <CardHeader>
        <CardTitle>Create invoice</CardTitle>
        <p className="text-sm text-slate-500">Generate an invoice for a student.</p>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-4">
          <select name="studentId" required value={studentId} onChange={(e) => setStudentId(e.target.value)} className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm">
            <option value="">Select student</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>{s.name} ({s.studentNumber})</option>
            ))}
          </select>
          <select name="feeStructureId" required value={feeStructureId} onChange={(e) => setFeeStructureId(e.target.value)} className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm">
            <option value="">Select fee structure</option>
            {feeStructures.map((fs) => (
              <option key={fs.id} value={fs.id}>{fs.name} ({fs.amount})</option>
            ))}
          </select>
          <select name="academicYearId" required className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm">
            <option value="">Academic year</option>
            {academicYears.map((y) => (
              <option key={y.id} value={y.id}>{y.name}</option>
            ))}
          </select>
          <select name="termId" className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm">
            <option value="">Term (optional)</option>
            {terms.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
          <input name="totalAmount" type="number" min="0" step="0.01" required placeholder="Total amount" className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm" />
          <input name="dueDate" type="date" className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm" />
          {state.message ? (
            <p className={`rounded-xl px-3 py-2 text-sm ${state.ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>{state.message}</p>
          ) : null}
          <Button type="submit" disabled={pending} className="w-full">{pending ? "Creating..." : "Create invoice"}</Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function RecordPaymentForm({
  invoices,
}: {
  invoices: InvoiceOption[];
}) {
  const [state, formAction, pending] = useActionState(recordPaymentAction, initialState);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Record payment</CardTitle>
        <p className="text-sm text-slate-500">Record a payment against an invoice.</p>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-4">
          <select name="invoiceId" required className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm">
            <option value="">Select invoice</option>
            {invoices.map((inv) => (
              <option key={inv.id} value={inv.id}>{inv.label}</option>
            ))}
          </select>
          <input name="amount" type="number" min="0.01" step="0.01" required placeholder="Amount" className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm" />
          <select name="method" required defaultValue="CASH" className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm">
            <option value="CASH">Cash</option>
            <option value="BANK_TRANSFER">Bank Transfer</option>
            <option value="MOBILE_MONEY">Mobile Money</option>
            <option value="CARD">Card</option>
            <option value="CHEQUE">Cheque</option>
          </select>
          <input name="reference" placeholder="Reference (optional)" className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm" />
          <textarea name="notes" placeholder="Notes (optional)" className="min-h-16 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          {state.message ? (
            <p className={`rounded-xl px-3 py-2 text-sm ${state.ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>{state.message}</p>
          ) : null}
          <Button type="submit" disabled={pending} className="w-full">{pending ? "Recording..." : "Record payment"}</Button>
        </form>
      </CardContent>
    </Card>
  );
}
