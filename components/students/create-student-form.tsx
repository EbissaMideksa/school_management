"use client";

import { useActionState, useState } from "react";
import { createStudentAction, promoteStudentAction } from "@/app/(dashboard)/students/actions";
import { type ActionState } from "@/lib/form-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type AcademicYear = { id: string; name: string };
type Grade = { id: string; code: string; name: string };
type Section = { id: string; code: string; gradeId: string };

const initialState: ActionState = { ok: false, message: "" };

export function CreateStudentForm({
  academicYears,
  grades,
  sections,
}: {
  academicYears: AcademicYear[];
  grades: Grade[];
  sections: Section[];
}) {
  const [state, action, pending] = useActionState(createStudentAction, initialState);
  const [gradeId, setGradeId] = useState(grades[0]?.id ?? "");
  const filteredSections = sections.filter((section) => section.gradeId === gradeId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Register student</CardTitle>
        <p className="text-sm text-slate-500">
          Create a student profile, register a guardian and enroll the student.
        </p>
      </CardHeader>
      <CardContent>
        <form action={action} className="space-y-5">
          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-slate-800">Student details</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <input name="firstName" required placeholder="First name" className="h-10 rounded-xl border border-slate-300 px-3 text-sm" />
              <input name="lastName" required placeholder="Last name" className="h-10 rounded-xl border border-slate-300 px-3 text-sm" />
              <input name="email" type="email" placeholder="Email (optional)" className="h-10 rounded-xl border border-slate-300 px-3 text-sm" />
              <input name="phone" placeholder="Phone (optional)" className="h-10 rounded-xl border border-slate-300 px-3 text-sm" />
              <input name="dateOfBirth" type="date" required className="h-10 rounded-xl border border-slate-300 px-3 text-sm" />
              <select name="gender" required className="h-10 rounded-xl border border-slate-300 px-3 text-sm">
                <option value="">Gender</option>
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
              </select>
              <input name="address" placeholder="Address (optional)" className="h-10 rounded-xl border border-slate-300 px-3 text-sm sm:col-span-2" />
            </div>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-slate-800">Guardian</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <input name="guardianFirstName" required placeholder="Guardian first name" className="h-10 rounded-xl border border-slate-300 px-3 text-sm" />
              <input name="guardianLastName" required placeholder="Guardian last name" className="h-10 rounded-xl border border-slate-300 px-3 text-sm" />
              <input name="guardianEmail" type="email" placeholder="Guardian email (optional)" className="h-10 rounded-xl border border-slate-300 px-3 text-sm" />
              <input name="guardianPhone" placeholder="Guardian phone (optional)" className="h-10 rounded-xl border border-slate-300 px-3 text-sm" />
              <input name="guardianRelation" defaultValue="GUARDIAN" placeholder="Relation" className="h-10 rounded-xl border border-slate-300 px-3 text-sm sm:col-span-2" />
            </div>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-slate-800">Enrollment</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <select name="academicYearId" required className="h-10 rounded-xl border border-slate-300 px-3 text-sm">
                <option value="">Academic year</option>
                {academicYears.map((year) => (
                  <option key={year.id} value={year.id}>
                    {year.name}
                  </option>
                ))}
              </select>
              <select
                name="gradeId"
                required
                value={gradeId}
                onChange={(event) => setGradeId(event.target.value)}
                className="h-10 rounded-xl border border-slate-300 px-3 text-sm"
              >
                <option value="">Grade</option>
                {grades.map((grade) => (
                  <option key={grade.id} value={grade.id}>
                    {grade.name}
                  </option>
                ))}
              </select>
              <select name="sectionId" required className="h-10 rounded-xl border border-slate-300 px-3 text-sm sm:col-span-2">
                <option value="">Section</option>
                {filteredSections.map((section) => (
                  <option key={section.id} value={section.id}>
                    Section {section.code}
                  </option>
                ))}
              </select>
            </div>
          </fieldset>

          {state.message ? (
            <p className={`rounded-xl px-3 py-2 text-sm ${state.ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
              {state.message}
            </p>
          ) : null}

          <Button type="submit" disabled={pending} className="w-full">
            {pending ? "Registering..." : "Register student"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}


export function PromoteStudentForm({
  studentId,
  academicYears,
  grades,
  sections,
}: {
  studentId: string;
  academicYears: { id: string; name: string }[];
  grades: { id: string; code: string; name: string }[];
  sections: { id: string; code: string; gradeId: string }[];
}) {
  const [state, formAction, pending] = useActionState(promoteStudentAction, { ok: false, message: "" });

  const [gradeId, setGradeId] = useState(grades[0]?.id ?? "");
  const filteredSections = sections.filter((section) => section.gradeId === gradeId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Promote student</CardTitle>
        <p className="text-sm text-slate-500">Enroll the student in a new academic year.</p>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-4">
          <input type="hidden" name="studentId" value={studentId} />
          <select name="academicYearId" required className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm">
            <option value="">Academic year</option>
            {academicYears.map((year) => (
              <option key={year.id} value={year.id}>
                {year.name}
              </option>
            ))}
          </select>
          <select
            name="gradeId"
            required
            value={gradeId}
            onChange={(event) => setGradeId(event.target.value)}
            className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm"
          >
            <option value="">Grade</option>
            {grades.map((grade) => (
              <option key={grade.id} value={grade.id}>
                {grade.name}
              </option>
            ))}
          </select>
          <select name="sectionId" required className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm">
            <option value="">Section</option>
            {filteredSections.map((section) => (
              <option key={section.id} value={section.id}>
                Section {section.code}
              </option>
            ))}
          </select>

          {state.message ? (
            <p className={`rounded-xl px-3 py-2 text-sm ${state.ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
              {state.message}
            </p>
          ) : null}

          <Button type="submit" disabled={pending} className="w-full">
            {pending ? "Promoting..." : "Promote student"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
