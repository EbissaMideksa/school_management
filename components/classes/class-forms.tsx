"use client";

import { useActionState } from "react";
import {
  createAcademicYearAction,
  createGradeAction,
  createSectionAction,
  createSubjectAction,
} from "@/app/(dashboard)/classes/actions";
import { type ActionState } from "@/lib/form-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const initialState: ActionState = { ok: false, message: "" };

export function AcademicYearForm() {
  const [state, action, pending] = useActionState(createAcademicYearAction, initialState);

  return (
    <Card>
      <CardHeader><CardTitle>Create academic year</CardTitle></CardHeader>
      <CardContent>
        <form action={action} className="space-y-3">
          <input name="name" required placeholder="2027/2028" className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm" />
          <div className="grid gap-3 sm:grid-cols-2">
            <input name="startDate" type="date" required className="h-10 rounded-xl border border-slate-300 px-3 text-sm" />
            <input name="endDate" type="date" required className="h-10 rounded-xl border border-slate-300 px-3 text-sm" />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" name="current" className="h-4 w-4 rounded border-slate-300 text-brand-600" />
            Set as current academic year
          </label>
          {state.message ? <p className={`rounded-xl px-3 py-2 text-sm ${state.ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>{state.message}</p> : null}
          <Button type="submit" disabled={pending} className="w-full">{pending ? "Saving..." : "Save academic year"}</Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function GradeForm() {
  const [state, action, pending] = useActionState(createGradeAction, initialState);

  return (
    <Card>
      <CardHeader><CardTitle>Create grade</CardTitle></CardHeader>
      <CardContent>
        <form action={action} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <input name="code" required placeholder="Grade code, e.g. 7" className="h-10 rounded-xl border border-slate-300 px-3 text-sm" />
            <input name="name" required placeholder="Grade name, e.g. Grade 7" className="h-10 rounded-xl border border-slate-300 px-3 text-sm" />
            <input name="level" type="number" min={1} placeholder="Level (optional)" className="h-10 rounded-xl border border-slate-300 px-3 text-sm sm:col-span-2" />
          </div>
          {state.message ? <p className={`rounded-xl px-3 py-2 text-sm ${state.ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>{state.message}</p> : null}
          <Button type="submit" disabled={pending} className="w-full">{pending ? "Saving..." : "Create grade"}</Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function SectionForm({ grades }: { grades: { id: string; code: string; name: string }[] }) {
  const [state, action, pending] = useActionState(createSectionAction, initialState);

  return (
    <Card>
      <CardHeader><CardTitle>Create section</CardTitle></CardHeader>
      <CardContent>
        <form action={action} className="space-y-3">
          <select name="gradeId" required className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm">
            <option value="">Grade</option>
            {grades.map((grade) => (
              <option key={grade.id} value={grade.id}>
                {grade.name}
              </option>
            ))}
          </select>
          <div className="grid gap-3 sm:grid-cols-2">
            <input name="code" required placeholder="Section code, e.g. A" className="h-10 rounded-xl border border-slate-300 px-3 text-sm" />
            <input name="name" placeholder="Section name (optional)" className="h-10 rounded-xl border border-slate-300 px-3 text-sm" />
            <input name="capacity" type="number" min={1} placeholder="Capacity (optional)" className="h-10 rounded-xl border border-slate-300 px-3 text-sm sm:col-span-2" />
          </div>
          {state.message ? <p className={`rounded-xl px-3 py-2 text-sm ${state.ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>{state.message}</p> : null}
          <Button type="submit" disabled={pending} className="w-full">{pending ? "Saving..." : "Create section"}</Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function SubjectForm() {
  const [state, action, pending] = useActionState(createSubjectAction, initialState);

  return (
    <Card>
      <CardHeader><CardTitle>Create subject</CardTitle></CardHeader>
      <CardContent>
        <form action={action} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <input name="code" required placeholder="Subject code, e.g. ART" className="h-10 rounded-xl border border-slate-300 px-3 text-sm" />
            <input name="name" required placeholder="Subject name" className="h-10 rounded-xl border border-slate-300 px-3 text-sm" />
          </div>
          <textarea name="description" placeholder="Description (optional)" className="min-h-20 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" name="isActive" defaultChecked className="h-4 w-4 rounded border-slate-300 text-brand-600" />
            Active subject
          </label>
          {state.message ? <p className={`rounded-xl px-3 py-2 text-sm ${state.ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>{state.message}</p> : null}
          <Button type="submit" disabled={pending} className="w-full">{pending ? "Saving..." : "Create subject"}</Button>
        </form>
      </CardContent>
    </Card>
  );
}