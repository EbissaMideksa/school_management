"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/session";
import { logAudit } from "@/lib/audit";
import { assessmentSchema } from "@/lib/student-validation";
import { createAssessment, getAssessmentById, updateAssessment, deleteAssessment } from "@/lib/services/assessments";
import { ConflictError, ValidationError } from "@/lib/services/errors";
import { failure, success, toActionState, type ActionState } from "@/lib/form-state";

export async function createAssessmentAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission("assessments.create");

  const parsed = assessmentSchema.safeParse({
    studentId: String(formData.get("studentId") ?? ""),
    subjectId: String(formData.get("subjectId") ?? ""),
    termId: String(formData.get("termId") ?? ""),
    academicYearId: String(formData.get("academicYearId") ?? ""),
    score: String(formData.get("score") ?? ""),
    maxScore: String(formData.get("maxScore") ?? ""),
    letterGrade: String(formData.get("letterGrade") ?? ""),
    comments: String(formData.get("comments") ?? ""),
  });

  if (!parsed.success) return toActionState(parsed.error);

  try {
    const result = await createAssessment({
      schoolId: session.user.schoolId,
      studentId: parsed.data.studentId,
      subjectId: parsed.data.subjectId,
      termId: parsed.data.termId,
      academicYearId: parsed.data.academicYearId,
      score: parsed.data.score,
      maxScore: parsed.data.maxScore,
      letterGrade: parsed.data.letterGrade || null,
      comments: parsed.data.comments || null,
    });

    await logAudit({
      schoolId: session.user.schoolId,
      userId: session.user.id,
      action: "assessments.create",
      entityType: "StudentAssessment",
      entityId: result.id,
      metadata: {
        studentId: result.studentId,
        subjectId: result.subjectId,
        termId: result.termId,
        academicYearId: result.academicYearId,
        score: result.score,
        maxScore: result.maxScore,
      },
    });

    revalidatePath("/assessments");
    revalidatePath("/dashboard");
    return success(`Assessment recorded for ${result.studentName}.`);
  } catch (error) {
    if (error instanceof ValidationError || error instanceof ConflictError) {
      return failure(error.message);
    }
    console.error("Failed to create assessment", error);
    return failure("Unable to record the assessment. Please try again.");
  }
}

export async function updateAssessmentAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission("assessments.update");

  const id = String(formData.get("id") ?? "");
  if (!id) return failure("Assessment ID is required.");

  const existing = await getAssessmentById(session.user.schoolId, id);
  if (!existing) return failure("Assessment not found.");

  const parsed = assessmentSchema.safeParse({
    studentId: existing.studentId,
    subjectId: existing.subjectId,
    termId: existing.termId,
    academicYearId: existing.academicYearId,
    score: String(formData.get("score") ?? existing.score),
    maxScore: String(formData.get("maxScore") ?? existing.maxScore),
    letterGrade: String(formData.get("letterGrade") ?? existing.letterGrade ?? ""),
    comments: String(formData.get("comments") ?? existing.comments ?? ""),
  });

  if (!parsed.success) return toActionState(parsed.error);

  try {
    const result = await updateAssessment(id, {
      schoolId: session.user.schoolId,
      score: parsed.data.score,
      maxScore: parsed.data.maxScore,
      letterGrade: parsed.data.letterGrade || null,
      comments: parsed.data.comments || null,
    });

    await logAudit({
      schoolId: session.user.schoolId,
      userId: session.user.id,
      action: "assessments.update",
      entityType: "StudentAssessment",
      entityId: result.id,
      metadata: { score: result.score, maxScore: result.maxScore },
    });

    revalidatePath("/assessments");
    return success(`Assessment updated for ${result.studentName}.`);
  } catch (error) {
    if (error instanceof ValidationError || error instanceof ConflictError) {
      return failure(error.message);
    }
    console.error("Failed to update assessment", error);
    return failure("Unable to update the assessment. Please try again.");
  }
}

export async function deleteAssessmentAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission("assessments.delete");

  const id = String(formData.get("id") ?? "");
  if (!id) return failure("Assessment ID is required.");

  try {
    await deleteAssessment(id, session.user.schoolId);

    await logAudit({
      schoolId: session.user.schoolId,
      userId: session.user.id,
      action: "assessments.delete",
      entityType: "StudentAssessment",
      entityId: id,
    });

    revalidatePath("/assessments");
    return success("Assessment deleted.");
  } catch (error) {
    if (error instanceof ValidationError) {
      return failure(error.message);
    }
    console.error("Failed to delete assessment", error);
    return failure("Unable to delete the assessment. Please try again.");
  }
}
