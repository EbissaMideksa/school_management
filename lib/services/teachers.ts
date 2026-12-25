import type { PrismaClient, TeacherStatus } from "@prisma/client";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ConflictError, ValidationError } from "@/lib/services/errors";

export type CreateTeacherInput = {
  schoolId: string;
  employeeNumber: string;
  firstName: string;
  lastName: string;
  email?: string | null;
  phone?: string | null;
  qualification?: string | null;
  specialization?: string | null;
  hireDate?: Date | null;
  status?: TeacherStatus;
};

export async function createTeacher(
  input: CreateTeacherInput,
  db: PrismaClient = prisma,
) {
  try {
    return await db.teacher.create({
      data: {
        schoolId: input.schoolId,
        employeeNumber: input.employeeNumber.trim(),
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        email: input.email?.trim().toLowerCase() || null,
        phone: input.phone?.trim() || null,
        qualification: input.qualification?.trim() || null,
        specialization: input.specialization?.trim() || null,
        hireDate: input.hireDate ?? null,
        status: input.status ?? "ACTIVE",
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ConflictError("A teacher with that employee number or email already exists.");
    }
    throw error;
  }
}

export async function assignTeacher(input: {
  schoolId: string;
  teacherId: string;
  subjectId: string;
  gradeId: string;
  sectionId: string;
  academicYearId: string;
}, db: PrismaClient = prisma) {
  return db.$transaction(async (tx) => {
    const [teacher, subject, grade, section, year] = await Promise.all([
      tx.teacher.findFirst({ where: { id: input.teacherId, schoolId: input.schoolId } }),
      tx.subject.findFirst({ where: { id: input.subjectId, schoolId: input.schoolId } }),
      tx.grade.findFirst({ where: { id: input.gradeId, schoolId: input.schoolId } }),
      tx.section.findFirst({ where: { id: input.sectionId } }),
      tx.academicYear.findFirst({ where: { id: input.academicYearId, schoolId: input.schoolId } }),
    ]);

    if (!teacher) throw new ValidationError("Invalid teacher.");
    if (!subject) throw new ValidationError("Invalid subject.");
    if (!grade) throw new ValidationError("Invalid grade.");
    if (!section || section.gradeId !== grade.id) {
      throw new ValidationError("Section does not belong to the selected grade.");
    }
    if (!year) throw new ValidationError("Invalid academic year.");

    const existing = await tx.teacherAssignment.findFirst({
      where: {
        teacherId: teacher.id,
        subjectId: subject.id,
        gradeId: grade.id,
        sectionId: section.id,
        academicYearId: year.id,
      },
    });
    if (existing) throw new ConflictError("This teacher is already assigned to that class and subject.");

    return tx.teacherAssignment.create({
      data: {
        teacherId: teacher.id,
        subjectId: subject.id,
        gradeId: grade.id,
        sectionId: section.id,
        academicYearId: year.id,
        status: "ACTIVE",
      },
    });
  });
}
