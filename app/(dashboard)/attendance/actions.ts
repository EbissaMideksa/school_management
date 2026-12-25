"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/session";
import { logAudit } from "@/lib/audit";
import { attendanceSchema } from "@/lib/student-validation";
import { createAttendance, getAttendanceById, updateAttendance, deleteAttendance } from "@/lib/services/attendance";
import { ConflictError, ValidationError } from "@/lib/services/errors";
import { failure, success, toActionState, type ActionState } from "@/lib/form-state";

function parseDate(value: string): Date | null {
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export async function createAttendanceAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission("attendance.create");

  const parsed = attendanceSchema.safeParse({
    studentId: String(formData.get("studentId") ?? ""),
    sectionId: String(formData.get("sectionId") ?? ""),
    academicYearId: String(formData.get("academicYearId") ?? ""),
    termId: String(formData.get("termId") ?? ""),
    date: String(formData.get("date") ?? ""),
    status: String(formData.get("status") ?? ""),
    notes: String(formData.get("notes") ?? ""),
  });

  if (!parsed.success) return toActionState(parsed.error);

  const date = parseDate(parsed.data.date);
  if (!date) return failure("Enter a valid date.");

  try {
    const result = await createAttendance({
      schoolId: session.user.schoolId,
      studentId: parsed.data.studentId,
      sectionId: parsed.data.sectionId || null,
      academicYearId: parsed.data.academicYearId,
      termId: parsed.data.termId || null,
      date,
      status: parsed.data.status,
      notes: parsed.data.notes || null,
    });

    await logAudit({
      schoolId: session.user.schoolId,
      userId: session.user.id,
      action: "attendance.create",
      entityType: "Attendance",
      entityId: result.id,
      metadata: {
        studentId: result.studentId,
        date: result.date,
        status: result.status,
      },
    });

    revalidatePath("/attendance");
    revalidatePath("/dashboard");
    return success(`Attendance recorded for ${result.studentName}.`);
  } catch (error) {
    if (error instanceof ValidationError || error instanceof ConflictError) {
      return failure(error.message);
    }
    console.error("Failed to create attendance", error);
    return failure("Unable to record the attendance. Please try again.");
  }
}

export async function updateAttendanceAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission("attendance.update");

  const id = String(formData.get("id") ?? "");
  if (!id) return failure("Attendance ID is required.");

  const existing = await getAttendanceById(session.user.schoolId, id);
  if (!existing) return failure("Attendance record not found.");

  const parsed = attendanceSchema.safeParse({
    studentId: existing.studentId,
    sectionId: existing.sectionId ?? "",
    academicYearId: existing.academicYearId,
    termId: existing.termId ?? "",
    date: existing.date.toISOString().slice(0, 10),
    status: String(formData.get("status") ?? existing.status),
    notes: String(formData.get("notes") ?? existing.notes ?? ""),
  });

  if (!parsed.success) return toActionState(parsed.error);

  try {
    const result = await updateAttendance(id, {
      schoolId: session.user.schoolId,
      status: parsed.data.status,
      notes: parsed.data.notes || null,
      sectionId: parsed.data.sectionId || null,
      termId: parsed.data.termId || null,
    });

    await logAudit({
      schoolId: session.user.schoolId,
      userId: session.user.id,
      action: "attendance.update",
      entityType: "Attendance",
      entityId: result.id,
      metadata: { status: result.status },
    });

    revalidatePath("/attendance");
    return success(`Attendance updated for ${result.studentName}.`);
  } catch (error) {
    if (error instanceof ValidationError || error instanceof ConflictError) {
      return failure(error.message);
    }
    console.error("Failed to update attendance", error);
    return failure("Unable to update the attendance. Please try again.");
  }
}

export async function deleteAttendanceAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission("attendance.delete");

  const id = String(formData.get("id") ?? "");
  if (!id) return failure("Attendance ID is required.");

  try {
    await deleteAttendance(id, session.user.schoolId);

    await logAudit({
      schoolId: session.user.schoolId,
      userId: session.user.id,
      action: "attendance.delete",
      entityType: "Attendance",
      entityId: id,
    });

    revalidatePath("/attendance");
    return success("Attendance record deleted.");
  } catch (error) {
    if (error instanceof ValidationError) {
      return failure(error.message);
    }
    console.error("Failed to delete attendance", error);
    return failure("Unable to delete the attendance record. Please try again.");
  }
}
