"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/session";
import { logAudit } from "@/lib/audit";
import {
  academicYearSchema,
  gradeSchema,
  sectionSchema,
  subjectSchema,
} from "@/lib/student-validation";
import {
  createAcademicYear,
  createGrade,
  createSection,
  createSubject,
} from "@/lib/services/academics";
import { ConflictError, ValidationError } from "@/lib/services/errors";
import { failure, success, toActionState, type ActionState } from "@/lib/form-state";

function parseDate(value: string): Date | null {
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export async function createAcademicYearAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission("classes.manage");

  const parsed = academicYearSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    startDate: String(formData.get("startDate") ?? ""),
    endDate: String(formData.get("endDate") ?? ""),
    current: formData.get("current") === "on",
  });

  if (!parsed.success) return toActionState(parsed.error);

  const startDate = parseDate(parsed.data.startDate);
  const endDate = parseDate(parsed.data.endDate);
  if (!startDate || !endDate) return failure("Enter valid start and end dates.");

  try {
    const year = await createAcademicYear({
      schoolId: session.user.schoolId,
      name: parsed.data.name,
      startDate,
      endDate,
      current: parsed.data.current,
    });

    await logAudit({
      schoolId: session.user.schoolId,
      userId: session.user.id,
      action: "classes.academic_year.create",
      entityType: "AcademicYear",
      entityId: year.id,
      metadata: { name: year.name, current: year.current },
    });

    revalidatePath("/classes");
    revalidatePath("/dashboard");
    return success(`Academic year ${year.name} saved.`);
  } catch (error) {
    if (error instanceof ValidationError || error instanceof ConflictError) {
      return failure(error.message);
    }
    console.error("Failed to create academic year", error);
    return failure("Unable to save the academic year.");
  }
}

export async function createGradeAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission("classes.manage");

  const levelValue = String(formData.get("level") ?? "");
  const parsed = gradeSchema.safeParse({
    code: String(formData.get("code") ?? ""),
    name: String(formData.get("name") ?? ""),
    level: levelValue ? Number(levelValue) : undefined,
  });

  if (!parsed.success) return toActionState(parsed.error);

  try {
    const grade = await createGrade({
      schoolId: session.user.schoolId,
      code: parsed.data.code,
      name: parsed.data.name,
      level: parsed.data.level ?? null,
    });

    await logAudit({
      schoolId: session.user.schoolId,
      userId: session.user.id,
      action: "classes.grade.create",
      entityType: "Grade",
      entityId: grade.id,
      metadata: { code: grade.code, name: grade.name },
    });

    revalidatePath("/classes");
    return success(`Grade ${grade.code} created.`);
  } catch (error) {
    if (error instanceof ValidationError || error instanceof ConflictError) {
      return failure(error.message);
    }
    console.error("Failed to create grade", error);
    return failure("Unable to create the grade.");
  }
}

export async function createSectionAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission("classes.manage");

  const capacityValue = String(formData.get("capacity") ?? "");
  const parsed = sectionSchema.safeParse({
    gradeId: String(formData.get("gradeId") ?? ""),
    code: String(formData.get("code") ?? ""),
    name: String(formData.get("name") ?? ""),
    capacity: capacityValue ? Number(capacityValue) : undefined,
  });

  if (!parsed.success) return toActionState(parsed.error);

  try {
    const section = await createSection({
      schoolId: session.user.schoolId,
      gradeId: parsed.data.gradeId,
      code: parsed.data.code,
      name: parsed.data.name || null,
      capacity: parsed.data.capacity ?? null,
    });

    await logAudit({
      schoolId: session.user.schoolId,
      userId: session.user.id,
      action: "classes.section.create",
      entityType: "Section",
      entityId: section.id,
      metadata: { gradeId: section.gradeId, code: section.code, capacity: section.capacity },
    });

    revalidatePath("/classes");
    return success(`Section ${section.code} created.`);
  } catch (error) {
    if (error instanceof ValidationError || error instanceof ConflictError) {
      return failure(error.message);
    }
    console.error("Failed to create section", error);
    return failure("Unable to create the section.");
  }
}

export async function createSubjectAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission("classes.manage");

  const parsed = subjectSchema.safeParse({
    code: String(formData.get("code") ?? ""),
    name: String(formData.get("name") ?? ""),
    description: String(formData.get("description") ?? ""),
    isActive: formData.get("isActive") === "on",
  });

  if (!parsed.success) return toActionState(parsed.error);

  try {
    const subject = await createSubject({
      schoolId: session.user.schoolId,
      code: parsed.data.code,
      name: parsed.data.name,
      description: parsed.data.description || null,
      isActive: parsed.data.isActive,
    });

    await logAudit({
      schoolId: session.user.schoolId,
      userId: session.user.id,
      action: "classes.subject.create",
      entityType: "Subject",
      entityId: subject.id,
      metadata: { code: subject.code, name: subject.name },
    });

    revalidatePath("/classes");
    return success(`Subject ${subject.code} created.`);
  } catch (error) {
    if (error instanceof ValidationError || error instanceof ConflictError) {
      return failure(error.message);
    }
    console.error("Failed to create subject", error);
    return failure("Unable to create the subject.");
  }
}
