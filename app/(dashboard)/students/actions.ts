"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/session";
import { logAudit } from "@/lib/audit";
import { studentSchema } from "@/lib/student-validation";
import { createStudent, promoteStudent } from "@/lib/services/students";
import { ConflictError, ValidationError } from "@/lib/services/errors";
import { failure, success, toActionState, type ActionState } from "@/lib/form-state";

function parseDate(value: string): Date | null {
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export async function createStudentAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission("students.create");

  const parsed = studentSchema.safeParse({
    firstName: String(formData.get("firstName") ?? ""),
    lastName: String(formData.get("lastName") ?? ""),
    email: String(formData.get("email") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    dateOfBirth: String(formData.get("dateOfBirth") ?? ""),
    gender: String(formData.get("gender") ?? ""),
    address: String(formData.get("address") ?? ""),
    guardianFirstName: String(formData.get("guardianFirstName") ?? ""),
    guardianLastName: String(formData.get("guardianLastName") ?? ""),
    guardianEmail: String(formData.get("guardianEmail") ?? ""),
    guardianPhone: String(formData.get("guardianPhone") ?? ""),
    guardianRelation: String(formData.get("guardianRelation") ?? "GUARDIAN"),
    academicYearId: String(formData.get("academicYearId") ?? ""),
    gradeId: String(formData.get("gradeId") ?? ""),
    sectionId: String(formData.get("sectionId") ?? ""),
  });

  if (!parsed.success) return toActionState(parsed.error);

  const dateOfBirth = parseDate(parsed.data.dateOfBirth);
  if (!dateOfBirth) return failure("Enter a valid date of birth.");

  try {
    const result = await createStudent({
      schoolId: session.user.schoolId,
      firstName: parsed.data.firstName,
      lastName: parsed.data.lastName,
      email: parsed.data.email || null,
      phone: parsed.data.phone || null,
      dateOfBirth,
      gender: parsed.data.gender,
      address: parsed.data.address || null,
      guardian: {
        firstName: parsed.data.guardianFirstName,
        lastName: parsed.data.guardianLastName,
        email: parsed.data.guardianEmail || null,
        phone: parsed.data.guardianPhone || null,
        relation: parsed.data.guardianRelation,
      },
      academicYearId: parsed.data.academicYearId,
      gradeId: parsed.data.gradeId,
      sectionId: parsed.data.sectionId,
    });

    await logAudit({
      schoolId: session.user.schoolId,
      userId: session.user.id,
      action: "students.create",
      entityType: "Student",
      entityId: result.student.id,
      metadata: {
        studentNumber: result.student.studentNumber,
        email: result.student.email,
        gradeId: parsed.data.gradeId,
        sectionId: parsed.data.sectionId,
        academicYearId: parsed.data.academicYearId,
      },
    });

    revalidatePath("/students");
    revalidatePath("/dashboard");
    redirect(`/students/${result.student.id}?created=1`);
  } catch (error) {
    if (error instanceof ValidationError || error instanceof ConflictError) {
      return failure(error.message);
    }
    console.error("Failed to create student", error);
    return failure("Unable to create the student. Please try again.");
  }
}

export async function promoteStudentAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission("students.update");

  const studentId = String(formData.get("studentId") ?? "");
  const academicYearId = String(formData.get("academicYearId") ?? "");
  const gradeId = String(formData.get("gradeId") ?? "");
  const sectionId = String(formData.get("sectionId") ?? "");

  if (!studentId || !academicYearId || !gradeId || !sectionId) {
    return failure("Please select an academic year, grade and section.");
  }

  try {
    const result = await promoteStudent({
      schoolId: session.user.schoolId,
      studentId,
      toAcademicYearId: academicYearId,
      gradeId,
      sectionId,
    });

    await logAudit({
      schoolId: session.user.schoolId,
      userId: session.user.id,
      action: "students.promote",
      entityType: "Student",
      entityId: studentId,
      metadata: { enrollmentId: result.enrollmentId, academicYearId, gradeId, sectionId },
    });

    revalidatePath("/students");
    revalidatePath("/dashboard");
    return success("Student promoted successfully.");
  } catch (error) {
    if (error instanceof ValidationError || error instanceof ConflictError) {
      return failure(error.message);
    }
    console.error("Failed to promote student", error);
    return failure("Unable to promote the student. Please try again.");
  }
}