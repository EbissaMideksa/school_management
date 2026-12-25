import type { PrismaClient } from "@prisma/client";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ConflictError, ValidationError } from "@/lib/services/errors";

export type CreateAttendanceInput = {
  schoolId: string;
  studentId: string;
  sectionId?: string | null;
  academicYearId: string;
  termId?: string | null;
  date: Date;
  status: "PRESENT" | "ABSENT" | "LATE" | "EXCUSED";
  notes?: string | null;
};

export type AttendanceRecord = {
  id: string;
  studentId: string;
  studentName: string;
  studentNumber: string;
  sectionId: string | null;
  sectionCode: string | null;
  academicYearId: string;
  academicYearName: string;
  termId: string | null;
  termName: string | null;
  date: Date;
  status: string;
  notes: string | null;
  recordedById: string | null;
  recordedByName: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export async function createAttendance(
  input: CreateAttendanceInput,
  db: PrismaClient = prisma,
): Promise<AttendanceRecord> {
  const [student, section, academicYear, term] = await Promise.all([
    db.student.findFirst({
      where: { id: input.studentId, schoolId: input.schoolId },
      select: { id: true, firstName: true, lastName: true, studentNumber: true },
    }),
    input.sectionId
      ? db.section.findFirst({
          where: { id: input.sectionId },
          select: { id: true, code: true, grade: { select: { schoolId: true } } },
        })
      : null,
    db.academicYear.findFirst({
      where: { id: input.academicYearId, schoolId: input.schoolId },
      select: { id: true, name: true },
    }),
    input.termId
      ? db.term.findFirst({
          where: { id: input.termId, schoolId: input.schoolId },
          select: { id: true, name: true, academicYearId: true },
        })
      : null,
  ]);

  if (!student) throw new ValidationError("Invalid student.");
  if (!academicYear) throw new ValidationError("Invalid academic year.");
  if (input.sectionId && !section) throw new ValidationError("Invalid section.");
  if (section && section.grade.schoolId !== input.schoolId) {
    throw new ValidationError("Section does not belong to this school.");
  }
  if (input.termId && !term) throw new ValidationError("Invalid term.");
  if (term && term.academicYearId !== input.academicYearId) {
    throw new ValidationError("The selected term does not belong to the selected academic year.");
  }

  try {
    const attendance = await db.attendance.create({
      data: {
        schoolId: input.schoolId,
        studentId: input.studentId,
        sectionId: input.sectionId ?? null,
        academicYearId: input.academicYearId,
        termId: input.termId ?? null,
        date: input.date,
        status: input.status,
        notes: input.notes?.trim() || null,
      },
      include: {
        recordedBy: { select: { firstName: true, lastName: true } },
      },
    });

    return {
      id: attendance.id,
      studentId: attendance.studentId,
      studentName: `${student.firstName} ${student.lastName}`,
      studentNumber: student.studentNumber,
      sectionId: attendance.sectionId,
      sectionCode: section?.code ?? null,
      academicYearId: attendance.academicYearId,
      academicYearName: academicYear.name,
      termId: attendance.termId,
      termName: term?.name ?? null,
      date: attendance.date,
      status: attendance.status,
      notes: attendance.notes,
      recordedById: attendance.recordedById,
      recordedByName: attendance.recordedBy
        ? `${attendance.recordedBy.firstName} ${attendance.recordedBy.lastName}`
        : null,
      createdAt: attendance.createdAt,
      updatedAt: attendance.updatedAt,
    };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ConflictError("An attendance record already exists for this student on this date.");
    }
    throw error;
  }
}

export async function getAttendance(
  schoolId: string,
  filters: {
    studentId?: string;
    sectionId?: string;
    academicYearId?: string;
    termId?: string;
    status?: string;
    startDate?: Date;
    endDate?: Date;
  } = {},
): Promise<AttendanceRecord[]> {
  const records = await prisma.attendance.findMany({
    where: {
      schoolId,
      ...(filters.studentId ? { studentId: filters.studentId } : {}),
      ...(filters.sectionId ? { sectionId: filters.sectionId } : {}),
      ...(filters.academicYearId ? { academicYearId: filters.academicYearId } : {}),
      ...(filters.termId ? { termId: filters.termId } : {}),
      ...(filters.status ? { status: filters.status as "PRESENT" | "ABSENT" | "LATE" | "EXCUSED" } : {}),
      ...(filters.startDate || filters.endDate
        ? {
            date: {
              ...(filters.startDate ? { gte: filters.startDate } : {}),
              ...(filters.endDate ? { lte: filters.endDate } : {}),
            },
          }
        : {}),
    },
    include: {
      student: { select: { firstName: true, lastName: true, studentNumber: true } },
      section: { select: { code: true } },
      academicYear: { select: { name: true } },
      term: { select: { name: true } },
      recordedBy: { select: { firstName: true, lastName: true } },
    },
    orderBy: { date: "desc" },
  });

  return records.map((r) => ({
    id: r.id,
    studentId: r.studentId,
    studentName: `${r.student.firstName} ${r.student.lastName}`,
    studentNumber: r.student.studentNumber,
    sectionId: r.sectionId,
    sectionCode: r.section?.code ?? null,
    academicYearId: r.academicYearId,
    academicYearName: r.academicYear.name,
    termId: r.termId,
    termName: r.term?.name ?? null,
    date: r.date,
    status: r.status,
    notes: r.notes,
    recordedById: r.recordedById,
    recordedByName: r.recordedBy
      ? `${r.recordedBy.firstName} ${r.recordedBy.lastName}`
      : null,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }));
}

export async function getAttendanceById(schoolId: string, id: string) {
  return prisma.attendance.findFirst({
    where: { id, schoolId },
    include: {
      student: { select: { firstName: true, lastName: true, studentNumber: true } },
      section: { select: { code: true } },
      academicYear: { select: { name: true } },
      term: { select: { name: true } },
      recordedBy: { select: { firstName: true, lastName: true } },
    },
  });
}

export async function updateAttendance(
  id: string,
  input: {
    schoolId: string;
    status?: "PRESENT" | "ABSENT" | "LATE" | "EXCUSED";
    notes?: string | null;
    sectionId?: string | null;
    termId?: string | null;
  },
  db: PrismaClient = prisma,
): Promise<AttendanceRecord> {
  const existing = await db.attendance.findFirst({
    where: { id, schoolId: input.schoolId },
    include: {
      student: { select: { firstName: true, lastName: true, studentNumber: true } },
      section: { select: { code: true } },
      academicYear: { select: { name: true } },
      term: { select: { name: true } },
      recordedBy: { select: { firstName: true, lastName: true } },
    },
  });

  if (!existing) throw new ValidationError("Attendance record not found.");

  const attendance = await db.attendance.update({
    where: { id },
    data: {
      ...(input.status ? { status: input.status } : {}),
      ...(input.notes !== undefined ? { notes: input.notes?.trim() || null } : {}),
      ...(input.sectionId !== undefined ? { sectionId: input.sectionId } : {}),
      ...(input.termId !== undefined ? { termId: input.termId } : {}),
    },
    include: {
      recordedBy: { select: { firstName: true, lastName: true } },
    },
  });

  return {
    id: attendance.id,
    studentId: attendance.studentId,
    studentName: `${existing.student.firstName} ${existing.student.lastName}`,
    studentNumber: existing.student.studentNumber,
    sectionId: attendance.sectionId,
    sectionCode: attendance.sectionId ? (existing.section?.code ?? null) : null,
    academicYearId: attendance.academicYearId,
    academicYearName: existing.academicYear.name,
    termId: attendance.termId,
    termName: attendance.termId ? (existing.term?.name ?? null) : null,
    date: attendance.date,
    status: attendance.status,
    notes: attendance.notes,
    recordedById: attendance.recordedById,
    recordedByName: attendance.recordedBy
      ? `${attendance.recordedBy.firstName} ${attendance.recordedBy.lastName}`
      : null,
    createdAt: attendance.createdAt,
    updatedAt: attendance.updatedAt,
  };
}

export async function deleteAttendance(id: string, schoolId: string, db: PrismaClient = prisma) {
  const existing = await db.attendance.findFirst({ where: { id, schoolId } });
  if (!existing) throw new ValidationError("Attendance record not found.");

  await db.attendance.delete({ where: { id } });
  return { id };
}
