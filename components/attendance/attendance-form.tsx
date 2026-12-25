"use client";

import { useActionState, useState } from "react";
import { createAttendanceAction } from "@/app/(dashboard)/attendance/actions";
import { type ActionState } from "@/lib/form-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type StudentOption = { id: string; name: string; studentNumber: string };
type TermOption = { id: string; name: string; academicYearId: string };
type AcademicYearOption = { id: string; name: string };

const initialState: ActionState = { ok: false, message: "" };

export function AttendanceForm({
  students,
  sections,
  terms,
  academicYears,
  grades,
}: {
  students: StudentOption[];
  sections: { id: string; code: string; gradeId: string }[];
  terms: TermOption[];
  academicYears: AcademicYearOption[];
  grades: { id: string; code: string; name: string }[];
}) {
  const [state, formAction, pending] = useActionState(createAttendanceAction, initialState);
  const [gradeId, setGradeId] = useState(grades[0]?.id ?? "");
  const [sectionId, setSectionId] = useState("");
  const filteredSections = sections.filter((s) => s.gradeId === gradeId);
  const [studentId, setStudentId] = useState(students[0]?.id ?? "");

  return (
    <Card>
      <CardHeader>
        <CardTitle>Record attendance</CardTitle>
        <p className="text-sm text-slate-500">
          Mark a student&apos;s attendance for a specific date.
        </p>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-5">
          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-slate-800">Attendance details</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                name="studentId"
                required
                value={studentId}
                onChange={(event) => setStudentId(event.target.value)}
                className="h-10 rounded-xl border border-slate-300 px-3 text-sm sm:col-span-2"
              >
                <option value="">Select student</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.studentNumber})
                  </option>
                ))}
              </select>
              <select
                name="academicYearId"
                required
                className="h-10 rounded-xl border border-slate-300 px-3 text-sm"
              >
                <option value="">Academic year</option>
                {academicYears.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.name}
                  </option>
                ))}
              </select>
              <select
                name="termId"
                className="h-10 rounded-xl border border-slate-300 px-3 text-sm"
              >
                <option value="">Term (optional)</option>
                {terms.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <select
                value={gradeId}
                onChange={(event) => setGradeId(event.target.value)}
                className="h-10 rounded-xl border border-slate-300 px-3 text-sm"
              >
                <option value="">Grade</option>
                {grades.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
              <select
                name="sectionId"
                value={sectionId}
                onChange={(event) => setSectionId(event.target.value)}
                className="h-10 rounded-xl border border-slate-300 px-3 text-sm"
              >
                <option value="">Section (optional)</option>
                {filteredSections.map((s) => (
                  <option key={s.id} value={s.id}>
                    Section {s.code}
                  </option>
                ))}
              </select>
              <input
                name="date"
                type="date"
                required
                className="h-10 rounded-xl border border-slate-300 px-3 text-sm"
              />
              <select
                name="status"
                required
                defaultValue="PRESENT"
                className="h-10 rounded-xl border border-slate-300 px-3 text-sm"
              >
                <option value="PRESENT">Present</option>
                <option value="ABSENT">Absent</option>
                <option value="LATE">Late</option>
                <option value="EXCUSED">Excused</option>
              </select>
              <textarea
                name="notes"
                placeholder="Notes (optional)"
                className="min-h-20 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
              />
            </div>
          </fieldset>

          {state.message ? (
            <p className={`rounded-xl px-3 py-2 text-sm ${state.ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
              {state.message}
            </p>
          ) : null}

          <Button type="submit" disabled={pending} className="w-full">
            {pending ? "Recording..." : "Record attendance"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
