import type { PrismaClient } from "@prisma/client";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ConflictError, ValidationError } from "@/lib/services/errors";

export type CreateAssessmentInput = {
  schoolId: string;
  studentId: string;
  subjectId: string;
  termId: string;
  academicYearId: string;
  score: number;
  maxScore: number;
  letterGrade?: string | null;
  comments?: string | null;
};

export type AssessmentRecord = {
  id: string;
  studentId: string;
  studentName: string;
  studentNumber: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  termId: string;
  termName: string;
  academicYearId: string;
  academicYearName: string;
  score: number;
  maxScore: number;
  letterGrade: string | null;
  comments: string | null;
  assessedById: string | null;
  assessedByName: string | null;
  assessedAt: Date;
  createdAt: Date;
  updatedAt: Date;
};

export async function createAssessment(
  input: CreateAssessmentInput,
  db: PrismaClient = prisma,
): Promise<AssessmentRecord> {
  const [
    student,
    subject,
    term,
    academicYear,
  ] = await Promise.all([
    db.student.findFirst({
      where: { id: input.studentId, schoolId: input.schoolId },
      select: { id: true, firstName: true, lastName: true, studentNumber: true },
    }),
    db.subject.findFirst({
      where: { id: input.subjectId, schoolId: input.schoolId },
      select: { id: true, code: true, name: true },
    }),
    db.term.findFirst({
      where: { id: input.termId, schoolId: input.schoolId },
      select: { id: true, name: true, academicYearId: true },
    }),
    db.academicYear.findFirst({
      where: { id: input.academicYearId, schoolId: input.schoolId },
      select: { id: true, name: true },
    }),
  ]);

  if (!student) throw new ValidationError("Invalid student.");
  if (!subject) throw new ValidationError("Invalid subject.");
  if (!term) throw new ValidationError("Invalid term.");
  if (!academicYear) throw new ValidationError("Invalid academic year.");
  if (term.academicYearId !== input.academicYearId) {
    throw new ValidationError("The selected term does not belong to the selected academic year.");
  }
  if (input.score > input.maxScore) {
    throw new ValidationError("Score cannot exceed max score.");
  }

  try {
    const assessment = await db.studentAssessment.create({
      data: {
        schoolId: input.schoolId,
        studentId: input.studentId,
        subjectId: input.subjectId,
        termId: input.termId,
        academicYearId: input.academicYearId,
        score: new Prisma.Decimal(input.score),
        maxScore: new Prisma.Decimal(input.maxScore),
        letterGrade: input.letterGrade?.trim() || null,
        comments: input.comments?.trim() || null,
        assessedAt: new Date(),
      },
      include: {
        assessedBy: { select: { firstName: true, lastName: true } },
      },
    });

    return {
      id: assessment.id,
      studentId: assessment.studentId,
      studentName: `${student.firstName} ${student.lastName}`,
      studentNumber: student.studentNumber,
      subjectId: assessment.subjectId,
      subjectCode: subject.code,
      subjectName: subject.name,
      termId: assessment.termId,
      termName: term.name,
      academicYearId: assessment.academicYearId,
      academicYearName: academicYear.name,
      score: assessment.score.toNumber(),
      maxScore: assessment.maxScore.toNumber(),
      letterGrade: assessment.letterGrade,
      comments: assessment.comments,
      assessedById: assessment.assessedById,
      assessedByName: assessment.assessedBy
        ? `${assessment.assessedBy.firstName} ${assessment.assessedBy.lastName}`
        : null,
      assessedAt: assessment.assessedAt,
      createdAt: assessment.createdAt,
      updatedAt: assessment.updatedAt,
    };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ConflictError("An assessment already exists for this student, subject, term and academic year.");
    }
    throw error;
  }
}

export async function getAssessments(
  schoolId: string,
  filters: {
    studentId?: string;
    subjectId?: string;
    termId?: string;
    academicYearId?: string;
  } = {},
): Promise<AssessmentRecord[]> {
  const assessments = await prisma.studentAssessment.findMany({
    where: {
      schoolId,
      ...(filters.studentId ? { studentId: filters.studentId } : {}),
      ...(filters.subjectId ? { subjectId: filters.subjectId } : {}),
      ...(filters.termId ? { termId: filters.termId } : {}),
      ...(filters.academicYearId ? { academicYearId: filters.academicYearId } : {}),
    },
    include: {
      student: { select: { firstName: true, lastName: true, studentNumber: true } },
      subject: { select: { code: true, name: true } },
      term: { select: { name: true } },
      academicYear: { select: { name: true } },
      assessedBy: { select: { firstName: true, lastName: true } },
    },
    orderBy: { assessedAt: "desc" },
  });

  return assessments.map((a) => ({
    id: a.id,
    studentId: a.studentId,
    studentName: `${a.student.firstName} ${a.student.lastName}`,
    studentNumber: a.student.studentNumber,
    subjectId: a.subjectId,
    subjectCode: a.subject.code,
    subjectName: a.subject.name,
    termId: a.termId,
    termName: a.term.name,
    academicYearId: a.academicYearId,
    academicYearName: a.academicYear.name,
    score: a.score.toNumber(),
    maxScore: a.maxScore.toNumber(),
    letterGrade: a.letterGrade,
    comments: a.comments,
    assessedById: a.assessedById,
    assessedByName: a.assessedBy
      ? `${a.assessedBy.firstName} ${a.assessedBy.lastName}`
      : null,
    assessedAt: a.assessedAt,
    createdAt: a.createdAt,
    updatedAt: a.updatedAt,
  }));
}

export async function getAssessmentById(schoolId: string, id: string) {
  return prisma.studentAssessment.findFirst({
    where: { id, schoolId },
    include: {
      student: { select: { firstName: true, lastName: true, studentNumber: true } },
      subject: { select: { code: true, name: true } },
      term: { select: { name: true } },
      academicYear: { select: { name: true } },
      assessedBy: { select: { firstName: true, lastName: true } },
    },
  });
}

export async function updateAssessment(
  id: string,
  input: {
    schoolId: string;
    score?: number;
    maxScore?: number;
    letterGrade?: string | null;
    comments?: string | null;
  },
  db: PrismaClient = prisma,
): Promise<AssessmentRecord> {
  const existing = await db.studentAssessment.findFirst({
    where: { id, schoolId: input.schoolId },
    include: {
      student: { select: { firstName: true, lastName: true, studentNumber: true } },
      subject: { select: { code: true, name: true } },
      term: { select: { name: true, academicYearId: true } },
      academicYear: { select: { name: true } },
      assessedBy: { select: { firstName: true, lastName: true } },
    },
  });

  if (!existing) throw new ValidationError("Assessment not found.");

  const scoreValue = input.score ?? existing.score.toNumber();
  const maxScoreValue = input.maxScore ?? existing.maxScore.toNumber();

  if (scoreValue > maxScoreValue) {
    throw new ValidationError("Score cannot exceed max score.");
  }

  try {
    const assessment = await db.studentAssessment.update({
      where: { id },
      data: {
        ...(input.score !== undefined ? { score: new Prisma.Decimal(input.score) } : {}),
        ...(input.maxScore !== undefined ? { maxScore: new Prisma.Decimal(input.maxScore) } : {}),
        ...(input.letterGrade !== undefined ? { letterGrade: input.letterGrade?.trim() || null } : {}),
        ...(input.comments !== undefined ? { comments: input.comments?.trim() || null } : {}),
      },
      include: {
        assessedBy: { select: { firstName: true, lastName: true } },
      },
    });

    return {
      id: assessment.id,
      studentId: assessment.studentId,
      studentName: `${existing.student.firstName} ${existing.student.lastName}`,
      studentNumber: existing.student.studentNumber,
      subjectId: assessment.subjectId,
      subjectCode: existing.subject.code,
      subjectName: existing.subject.name,
      termId: assessment.termId,
      termName: existing.term.name,
      academicYearId: assessment.academicYearId,
      academicYearName: existing.academicYear.name,
      score: assessment.score.toNumber(),
      maxScore: assessment.maxScore.toNumber(),
      letterGrade: assessment.letterGrade,
      comments: assessment.comments,
      assessedById: assessment.assessedById,
      assessedByName: assessment.assessedBy
        ? `${assessment.assessedBy.firstName} ${assessment.assessedBy.lastName}`
        : null,
      assessedAt: assessment.assessedAt,
      createdAt: assessment.createdAt,
      updatedAt: assessment.updatedAt,
    };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ConflictError("An assessment already exists for this student, subject, term and academic year.");
    }
    throw error;
  }
}

export async function deleteAssessment(id: string, schoolId: string, db: PrismaClient = prisma) {
  const existing = await db.studentAssessment.findFirst({ where: { id, schoolId } });
  if (!existing) throw new ValidationError("Assessment not found.");

  await db.studentAssessment.delete({ where: { id } });
  return { id };
}
