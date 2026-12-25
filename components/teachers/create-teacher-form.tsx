"use client";

import { useActionState, useState } from "react";
import { createTeacherAction, assignTeacherAction } from "@/app/(dashboard)/teachers/actions";
import { type ActionState } from "@/lib/form-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const initialState: ActionState = { ok: false, message: "" };

export function CreateTeacherForm() {
  const [state, action, pending] = useActionState(createTeacherAction, initialState);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Add teacher</CardTitle>
        <p className="text-sm text-slate-500">Register a teacher and their employment profile.</p>
      </CardHeader>
      <CardContent>
        <form action={action} className="space-y-4">
          <input name="employeeNumber" required placeholder="Employee number" className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm" />
          <div className="grid gap-3 sm:grid-cols-2">
            <input name="firstName" required placeholder="First name" className="h-10 rounded-xl border border-slate-300 px-3 text-sm" />
            <input name="lastName" required placeholder="Last name" className="h-10 rounded-xl border border-slate-300 px-3 text-sm" />
            <input name="email" type="email" placeholder="Email (optional)" className="h-10 rounded-xl border border-slate-300 px-3 text-sm" />
            <input name="phone" placeholder="Phone (optional)" className="h-10 rounded-xl border border-slate-300 px-3 text-sm" />
            <input name="qualification" placeholder="Qualification (optional)" className="h-10 rounded-xl border border-slate-300 px-3 text-sm" />
            <input name="specialization" placeholder="Specialization (optional)" className="h-10 rounded-xl border border-slate-300 px-3 text-sm" />
            <input name="hireDate" type="date" className="h-10 rounded-xl border border-slate-300 px-3 text-sm" />
            <select name="status" defaultValue="ACTIVE" className="h-10 rounded-xl border border-slate-300 px-3 text-sm">
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="LEAVE">On leave</option>
            </select>
          </div>

          {state.message ? (
            <p className={`rounded-xl px-3 py-2 text-sm ${state.ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
              {state.message}
            </p>
          ) : null}

          <Button type="submit" disabled={pending} className="w-full">
            {pending ? "Saving..." : "Create teacher"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function AssignTeacherForm({
  teachers,
  subjects,
  grades,
  sections,
  academicYears,
}: {
  teachers: { id: string; name: string }[];
  subjects: { id: string; code: string; name: string }[];
  grades: { id: string; code: string; name: string }[];
  sections: { id: string; code: string; gradeId: string }[];
  academicYears: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(assignTeacherAction, initialState);
  const [gradeId, setGradeId] = useState(grades[0]?.id ?? "");
  const filteredSections = sections.filter((section) => section.gradeId === gradeId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Assign teacher</CardTitle>
        <p className="text-sm text-slate-500">Assign a teacher to a subject and class.</p>
      </CardHeader>
      <CardContent>
        <form action={action} className="space-y-4">
          <select name="teacherId" required className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm">
            <option value="">Teacher</option>
            {teachers.map((teacher) => (
              <option key={teacher.id} value={teacher.id}>
                {teacher.name}
              </option>
            ))}
          </select>
          <select name="subjectId" required className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm">
            <option value="">Subject</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.code} - {subject.name}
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
          <select name="academicYearId" required className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm">
            <option value="">Academic year</option>
            {academicYears.map((year) => (
              <option key={year.id} value={year.id}>
                {year.name}
              </option>
            ))}
          </select>

          {state.message ? (
            <p className={`rounded-xl px-3 py-2 text-sm ${state.ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
              {state.message}
            </p>
          ) : null}

          <Button type="submit" disabled={pending} className="w-full">
            {pending ? "Assigning..." : "Assign teacher"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}