import type { Gender, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ConflictError, ValidationError } from "@/lib/services/errors";

export type CreateStudentInput = {
  schoolId: string;
  firstName: string;
  lastName: string;
  email?: string | null;
  phone?: string | null;
  dateOfBirth: Date;
  gender: Gender;
  address?: string | null;
  guardian: {
    firstName: string;
    lastName: string;
    email?: string | null;
    phone?: string | null;
    relation?: string;
  };
  academicYearId: string;
  gradeId: string;
  sectionId: string;
};

export type StudentWithRelations = {
  student: {
    id: string;
    studentNumber: string;
    firstName: string;
    lastName: string;
    email: string | null;
    phone: string | null;
    dateOfBirth: Date;
    gender: Gender;
    address: string | null;
    status: string;
  };
  guardian: {
    id: string;
    firstName: string;
    lastName: string;
    email: string | null;
    phone: string | null;
  };
  enrollment: {
    id: string;
    academicYearId: string;
    gradeId: string;
    sectionId: string;
    status: string;
  };
};

export async function createStudent(
  input: CreateStudentInput,
  db: PrismaClient = prisma,
): Promise<StudentWithRelations> {
  return db.$transaction(async (tx) => {
    const [year, grade, section] = await Promise.all([
      tx.academicYear.findFirst({ where: { id: input.academicYearId, schoolId: input.schoolId } }),
      tx.grade.findFirst({ where: { id: input.gradeId, schoolId: input.schoolId } }),
      tx.section.findFirst({ where: { id: input.sectionId } }),
    ]);

    if (!year) throw new ValidationError("Invalid academic year.");
    if (!grade || grade.schoolId !== input.schoolId) throw new ValidationError("Invalid grade.");
    if (!section || section.gradeId !== grade.id) {
      throw new ValidationError("Section does not belong to the selected grade.");
    }

    const activeEnrollments = await tx.enrollment.count({
      where: { sectionId: section.id, academicYearId: year.id, status: "ACTIVE" },
    });
    if (section.capacity !== null && activeEnrollments >= section.capacity) {
      throw new ValidationError(
        `Section ${section.code} is full (capacity ${section.capacity}).`,
      );
    }

    const school = await tx.school.update({
      where: { id: input.schoolId },
      data: { studentNumberSeq: { increment: 1 } },
      select: { studentNumberSeq: true },
    });

    const studentNumber = `SMS-${new Date(year.startDate).getUTCFullYear()}-${String(
      school.studentNumberSeq,
    ).padStart(4, "0")}`;

    const email = input.email?.trim().toLowerCase() || null;
    const guardianEmail = input.guardian.email?.trim().toLowerCase() || null;

    let guardian = guardianEmail
      ? await tx.guardian.findFirst({ where: { schoolId: input.schoolId, email: guardianEmail } })
      : null;

    if (!guardian) {
      guardian = await tx.guardian.create({
        data: {
          schoolId: input.schoolId,
          firstName: input.guardian.firstName,
          lastName: input.guardian.lastName,
          email: guardianEmail,
          phone: input.guardian.phone?.trim() || null,
        },
      });
    }

    const student = await tx.student.create({
      data: {
        schoolId: input.schoolId,
        studentNumber,
        firstName: input.firstName,
        lastName: input.lastName,
        email,
        phone: input.phone?.trim() || null,
        dateOfBirth: input.dateOfBirth,
        gender: input.gender,
        address: input.address?.trim() || null,
        status: "ACTIVE",
      },
    });

    await tx.studentGuardian.create({
      data: {
        studentId: student.id,
        guardianId: guardian.id,
        relation: input.guardian.relation ?? "GUARDIAN",
        isPrimary: true,
      },
    });

    const enrollment = await tx.enrollment.create({
      data: {
        studentId: student.id,
        academicYearId: year.id,
        gradeId: grade.id,
        sectionId: section.id,
        status: "ACTIVE",
      },
    });

    return {
      student: {
        id: student.id,
        studentNumber: student.studentNumber,
        firstName: student.firstName,
        lastName: student.lastName,
        email: student.email,
        phone: student.phone,
        dateOfBirth: student.dateOfBirth,
        gender: student.gender,
        address: student.address,
        status: student.status,
      },
      guardian: {
        id: guardian.id,
        firstName: guardian.firstName,
        lastName: guardian.lastName,
        email: guardian.email,
        phone: guardian.phone,
      },
      enrollment: {
        id: enrollment.id,
        academicYearId: enrollment.academicYearId,
        gradeId: enrollment.gradeId,
        sectionId: enrollment.sectionId,
        status: enrollment.status,
      },
    };
  });
}

export async function promoteStudent(input: {
  schoolId: string;
  studentId: string;
  toAcademicYearId: string;
  gradeId: string;
  sectionId: string;
}): Promise<{ enrollmentId: string; status: string }> {
  return prisma.$transaction(async (tx) => {
    const student = await tx.student.findFirst({
      where: { id: input.studentId, schoolId: input.schoolId, deletedAt: null },
    });
    if (!student) throw new ValidationError("Student not found.");

    const current = await tx.enrollment.findFirst({
      where: { studentId: student.id, status: "ACTIVE" },
      include: { academicYear: true },
    });
    if (!current) throw new ValidationError("Student has no active enrollment.");
    if (current.academicYearId === input.toAcademicYearId) {
      throw new ConflictError("Student is already enrolled in the selected academic year.");
    }

    const [year, grade, section] = await Promise.all([
      tx.academicYear.findFirst({ where: { id: input.toAcademicYearId, schoolId: input.schoolId } }),
      tx.grade.findFirst({ where: { id: input.gradeId, schoolId: input.schoolId } }),
      tx.section.findFirst({ where: { id: input.sectionId } }),
    ]);

    if (!year) throw new ValidationError("Invalid academic year.");
    if (!grade || grade.schoolId !== input.schoolId) throw new ValidationError("Invalid grade.");
    if (!section || section.gradeId !== grade.id) {
      throw new ValidationError("Section does not belong to the selected grade.");
    }

    const existingTarget = await tx.enrollment.findFirst({
      where: { studentId: student.id, academicYearId: input.toAcademicYearId },
    });
    if (existingTarget) throw new ConflictError("Student already has an enrollment in this academic year.");

    const activeEnrollments = await tx.enrollment.count({
      where: { sectionId: section.id, academicYearId: year.id, status: "ACTIVE" },
    });
    if (section.capacity !== null && activeEnrollments >= section.capacity) {
      throw new ValidationError(`Section ${section.code} is full (capacity ${section.capacity}).`);
    }

    await tx.enrollment.update({
      where: { id: current.id },
      data: { status: "COMPLETED", completedAt: new Date() },
    });

    const enrollment = await tx.enrollment.create({
      data: {
        studentId: student.id,
        academicYearId: year.id,
        gradeId: grade.id,
        sectionId: section.id,
        status: "ACTIVE",
      },
    });

    await tx.student.update({
      where: { id: student.id },
      data: { status: "ACTIVE" },
    });

    return { enrollmentId: enrollment.id, status: enrollment.status };
  });
}

export async function getStudentDetail(schoolId: string, studentId: string) {
  return prisma.student.findFirst({
    where: { id: studentId, schoolId, deletedAt: null },
    include: {
      guardians: { include: { guardian: true } },
      enrollments: {
        orderBy: { enrolledAt: "desc" },
        include: {
          academicYear: true,
          grade: true,
          section: true,
        },
      },
    },
  });
}
