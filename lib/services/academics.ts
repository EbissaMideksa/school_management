import type { PrismaClient } from "@prisma/client";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ConflictError, ValidationError } from "@/lib/services/errors";

export async function createAcademicYear(
  input: {
    schoolId: string;
    name: string;
    startDate: Date;
    endDate: Date;
    current?: boolean;
  },
  db: PrismaClient = prisma,
) {
  if (input.endDate <= input.startDate) {
    throw new ValidationError("End date must be after the start date.");
  }

  return db.$transaction(async (tx) => {
    if (input.current) {
      await tx.academicYear.updateMany({
        where: { schoolId: input.schoolId, current: true },
        data: { current: false },
      });
    }

    const existing = await tx.academicYear.findFirst({
      where: { schoolId: input.schoolId, name: input.name },
    });

    if (existing) {
      return tx.academicYear.update({
        where: { id: existing.id },
        data: {
          startDate: input.startDate,
          endDate: input.endDate,
          current: input.current ?? existing.current,
        },
      });
    }

    return tx.academicYear.create({
      data: {
        schoolId: input.schoolId,
        name: input.name,
        startDate: input.startDate,
        endDate: input.endDate,
        current: input.current ?? false,
      },
    });
  });
}

export async function createGrade(
  input: { schoolId: string; code: string; name: string; level?: number | null },
  db: PrismaClient = prisma,
) {
  try {
    return await db.grade.create({
      data: {
        schoolId: input.schoolId,
        code: input.code.trim(),
        name: input.name.trim(),
        level: input.level ?? null,
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ConflictError("That grade code already exists.");
    }
    throw error;
  }
}

export async function createSection(
  input: { schoolId: string; gradeId: string; code: string; name?: string | null; capacity?: number | null },
  db: PrismaClient = prisma,
) {
  const grade = await db.grade.findFirst({ where: { id: input.gradeId, schoolId: input.schoolId } });
  if (!grade) throw new ValidationError("Invalid grade.");

  try {
    return await db.section.create({
      data: {
        gradeId: grade.id,
        code: input.code.trim(),
        name: input.name?.trim() || null,
        capacity: input.capacity ?? null,
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ConflictError("That section code already exists for this grade.");
    }
    throw error;
  }
}

export async function createSubject(
  input: { schoolId: string; code: string; name: string; description?: string | null; isActive?: boolean },
  db: PrismaClient = prisma,
) {
  try {
    return await db.subject.create({
      data: {
        schoolId: input.schoolId,
        code: input.code.trim(),
        name: input.name.trim(),
        description: input.description?.trim() || null,
        isActive: input.isActive ?? true,
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ConflictError("That subject code already exists.");
    }
    throw error;
  }
}
