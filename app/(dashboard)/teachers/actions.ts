"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/session";
import { logAudit } from "@/lib/audit";
import { teacherSchema, teacherAssignmentSchema } from "@/lib/student-validation";
import { assignTeacher, createTeacher } from "@/lib/services/teachers";
import { ConflictError, ValidationError } from "@/lib/services/errors";
import { failure, success, toActionState, type ActionState } from "@/lib/form-state";

function parseDate(value: string): Date | null {
  if (!value) return null;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export async function createTeacherAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission("teachers.create");

  const parsed = teacherSchema.safeParse({
    employeeNumber: String(formData.get("employeeNumber") ?? ""),
    firstName: String(formData.get("firstName") ?? ""),
    lastName: String(formData.get("lastName") ?? ""),
    email: String(formData.get("email") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    qualification: String(formData.get("qualification") ?? ""),
    specialization: String(formData.get("specialization") ?? ""),
    hireDate: String(formData.get("hireDate") ?? ""),
    status: String(formData.get("status") ?? "ACTIVE"),
  });

  if (!parsed.success) return toActionState(parsed.error);

  const hireDate = parseDate(parsed.data.hireDate ?? "");
  if (parsed.data.hireDate && !hireDate) return failure("Enter a valid hire date.");

  try {
    const teacher = await createTeacher({
      schoolId: session.user.schoolId,
      employeeNumber: parsed.data.employeeNumber,
      firstName: parsed.data.firstName,
      lastName: parsed.data.lastName,
      email: parsed.data.email || null,
      phone: parsed.data.phone || null,
      qualification: parsed.data.qualification || null,
      specialization: parsed.data.specialization || null,
      hireDate,
      status: parsed.data.status,
    });

    await logAudit({
      schoolId: session.user.schoolId,
      userId: session.user.id,
      action: "teachers.create",
      entityType: "Teacher",
      entityId: teacher.id,
      metadata: { employeeNumber: teacher.employeeNumber, email: teacher.email },
    });

    revalidatePath("/teachers");
    revalidatePath("/dashboard");
    return success(`Teacher ${teacher.employeeNumber} created.`);
  } catch (error) {
    if (error instanceof ValidationError || error instanceof ConflictError) {
      return failure(error.message);
    }
    console.error("Failed to create teacher", error);
    return failure("Unable to create the teacher. Please try again.");
  }
}

export async function assignTeacherAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission("teachers.update");

  const parsed = teacherAssignmentSchema.safeParse({
    teacherId: String(formData.get("teacherId") ?? ""),
    subjectId: String(formData.get("subjectId") ?? ""),
    gradeId: String(formData.get("gradeId") ?? ""),
    sectionId: String(formData.get("sectionId") ?? ""),
    academicYearId: String(formData.get("academicYearId") ?? ""),
  });

  if (!parsed.success) return toActionState(parsed.error);

  try {
    const assignment = await assignTeacher({
      schoolId: session.user.schoolId,
      teacherId: parsed.data.teacherId,
      subjectId: parsed.data.subjectId,
      gradeId: parsed.data.gradeId,
      sectionId: parsed.data.sectionId,
      academicYearId: parsed.data.academicYearId,
    });

    await logAudit({
      schoolId: session.user.schoolId,
      userId: session.user.id,
      action: "teachers.assign",
      entityType: "TeacherAssignment",
      entityId: assignment.id,
      metadata: {
        teacherId: parsed.data.teacherId,
        subjectId: parsed.data.subjectId,
        gradeId: parsed.data.gradeId,
        sectionId: parsed.data.sectionId,
        academicYearId: parsed.data.academicYearId,
      },
    });

    revalidatePath("/teachers");
    revalidatePath("/dashboard");
    return success("Teacher assignment created.");
  } catch (error) {
    if (error instanceof ValidationError || error instanceof ConflictError) {
      return failure(error.message);
    }
    console.error("Failed to assign teacher", error);
    return failure("Unable to assign the teacher. Please try again.");
  }
}