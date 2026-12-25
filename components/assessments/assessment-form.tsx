"use client";

import { useActionState, useState } from "react";
import { createAssessmentAction, updateAssessmentAction } from "@/app/(dashboard)/assessments/actions";
import { type ActionState } from "@/lib/form-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type StudentOption = { id: string; name: string; studentNumber: string };
type SubjectOption = { id: string; code: string; name: string };
type TermOption = { id: string; name: string; academicYearId: string };
type AcademicYearOption = { id: string; name: string };

const initialState: ActionState = { ok: false, message: "" };

type AssessmentFormMode = "create" | "edit";

type AssessmentFormProps = {
  mode?: AssessmentFormMode;
  students: StudentOption[];
  subjects: SubjectOption[];
  terms: TermOption[];
  academicYears: AcademicYearOption[];
  initialData?: {
    id: string;
    studentId: string;
    subjectId: string;
    termId: string;
    academicYearId: string;
    score: number;
    maxScore: number;
    letterGrade: string | null;
    comments: string | null;
  };
};

export function AssessmentForm({
  mode = "create",
  students,
  subjects,
  terms,
  academicYears,
  initialData,
}: AssessmentFormProps) {
  const action = mode === "edit" ? updateAssessmentAction : createAssessmentAction;
  const [state, formAction, pending] = useActionState(action, initialState);

  const [studentId, setStudentId] = useState(initialData?.studentId ?? students[0]?.id ?? "");
  const [score, setScore] = useState(initialData?.score?.toString() ?? "");
  const [maxScore, setMaxScore] = useState(initialData?.maxScore?.toString() ?? "");
  const [letterGrade, setLetterGrade] = useState(initialData?.letterGrade ?? "");
  const [comments, setComments] = useState(initialData?.comments ?? "");

  const filteredSubjects = subjects;
  const filteredTerms = terms;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{mode === "edit" ? "Edit assessment" : "Record assessment"}</CardTitle>
        <p className="text-sm text-slate-500">
          Record a student\u2019s assessment score for a subject in a term.
        </p>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-5">
          {mode === "edit" && (
            <input type="hidden" name="id" value={initialData?.id ?? ""} />
          )}
          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-slate-800">Assessment details</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                name="studentId"
                required
                value={studentId}
                onChange={(event) => setStudentId(event.target.value)}
                className="h-10 rounded-xl border border-slate-300 px-3 text-sm sm:col-span-2"
              >
                <option value="">Select student</option>
                {students.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.name} ({student.studentNumber})
                  </option>
                ))}
              </select>
              <select
                name="subjectId"
                required
                value={initialData?.subjectId ?? ""}
                className="h-10 rounded-xl border border-slate-300 px-3 text-sm"
              >
                <option value="">Select subject</option>
                {filteredSubjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.code} \u2013 {subject.name}
                  </option>
                ))}
              </select>
              <select
                name="academicYearId"
                required
                value={initialData?.academicYearId ?? ""}
                className="h-10 rounded-xl border border-slate-300 px-3 text-sm"
              >
                <option value="">Academic year</option>
                {academicYears.map((year) => (
                  <option key={year.id} value={year.id}>
                    {year.name}
                  </option>
                ))}
              </select>
              <select
                name="termId"
                required
                value={initialData?.termId ?? ""}
                className="h-10 rounded-xl border border-slate-300 px-3 text-sm sm:col-span-2"
              >
                <option value="">Term</option>
                {filteredTerms.map((term) => (
                  <option key={term.id} value={term.id}>
                    {term.name}
                  </option>
                ))}
              </select>
            </div>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-slate-800">Score</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                name="score"
                type="number"
                min="0"
                step="0.01"
                required
                value={score}
                onChange={(event) => setScore(event.target.value)}
                placeholder="Score"
                className="h-10 rounded-xl border border-slate-300 px-3 text-sm"
              />
              <input
                name="maxScore"
                type="number"
                min="1"
                step="0.01"
                required
                value={maxScore}
                onChange={(event) => setMaxScore(event.target.value)}
                placeholder="Max score"
                className="h-10 rounded-xl border border-slate-300 px-3 text-sm"
              />
              <input
                name="letterGrade"
                placeholder="Letter grade (e.g. A, B+)"
                value={letterGrade}
                onChange={(event) => setLetterGrade(event.target.value)}
                className="h-10 rounded-xl border border-slate-300 px-3 text-sm sm:col-span-2"
              />
              <textarea
                name="comments"
                placeholder="Comments (optional)"
                value={comments}
                onChange={(event) => setComments(event.target.value)}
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
            {pending ? "Saving..." : mode === "edit" ? "Update assessment" : "Record assessment"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
