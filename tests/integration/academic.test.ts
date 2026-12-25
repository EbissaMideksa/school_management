import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { seedDatabase } from "@/prisma/seed";
import {
  createStudent,
  getStudentDetail,
  promoteStudent,
} from "@/lib/services/students";
import { createTeacher, assignTeacher } from "@/lib/services/teachers";
import { createAcademicYear, createGrade, createSection, createSubject } from "@/lib/services/academics";
import { createAssessment, getAssessments, getAssessmentById, updateAssessment, deleteAssessment } from "@/lib/services/assessments";
import { createAttendance, getAttendance, getAttendanceById, updateAttendance, deleteAttendance } from "@/lib/services/attendance";
import { createFeeStructure, createInvoice, recordPayment, getFeeStructures, getInvoices, getInvoiceById, issueInvoice, cancelInvoice, deleteFeeStructure, deleteInvoice } from "@/lib/services/fees";
import { ConflictError, ValidationError } from "@/lib/services/errors";

beforeAll(async () => {
  await seedDatabase(prisma);
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("academic services", () => {
  it("creates a student with guardian and enrollment", async () => {
    const school = await prisma.school.findFirstOrThrow();
    const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
    const grade = await prisma.grade.findFirstOrThrow({ where: { schoolId: school.id, code: "1" } });
    const section = await prisma.section.findFirstOrThrow({ where: { gradeId: grade.id, code: "A" } });

    const result = await createStudent({
      schoolId: school.id,
      firstName: "Test",
      lastName: "Student",
      email: "test.student@students.school.test",
      dateOfBirth: new Date("2019-01-01T00:00:00Z"),
      gender: "FEMALE",
      guardian: {
        firstName: "Test",
        lastName: "Guardian",
        email: "test.guardian@guardians.school.test",
        relation: "MOTHER",
      },
      academicYearId: year.id,
      gradeId: grade.id,
      sectionId: section.id,
    });

    expect(result.student.studentNumber).toMatch(/^SMS-2026-\d{4}$/);
    expect(result.enrollment.status).toBe("ACTIVE");
    expect(result.guardian.email).toBe("test.guardian@guardians.school.test");

    const detail = await getStudentDetail(school.id, result.student.id);
    expect(detail?.guardians).toHaveLength(1);
    expect(detail?.enrollments).toHaveLength(1);

    await prisma.student.delete({ where: { id: result.student.id } });
  });

  it("rejects enrollment when the section is full", async () => {
    const school = await prisma.school.findFirstOrThrow();
    const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
    const grade = await createGrade({ schoolId: school.id, code: "99", name: "Grade 99", level: 99 });

    const section = await createSection({
      schoolId: school.id,
      gradeId: grade.id,
      code: "Z",
      capacity: 1,
    });

    try {
      await createStudent({
        schoolId: school.id,
        firstName: "Capacity",
        lastName: "One",
        email: "capacity.one@test.local",
        dateOfBirth: new Date("2019-01-01T00:00:00Z"),
        gender: "MALE",
        guardian: { firstName: "Guardian", lastName: "One", relation: "GUARDIAN" },
        academicYearId: year.id,
        gradeId: grade.id,
        sectionId: section.id,
      });

      await expect(
        createStudent({
          schoolId: school.id,
          firstName: "Capacity",
          lastName: "Two",
          email: "capacity.two@test.local",
          dateOfBirth: new Date("2019-01-01T00:00:00Z"),
          gender: "MALE",
          guardian: { firstName: "Guardian", lastName: "Two", relation: "GUARDIAN" },
          academicYearId: year.id,
          gradeId: grade.id,
          sectionId: section.id,
        }),
      ).rejects.toBeInstanceOf(ValidationError);
    } finally {
      await prisma.student.deleteMany({ where: { schoolId: school.id, email: { in: ["capacity.one@test.local", "capacity.two@test.local"] } } });
      await prisma.section.delete({ where: { id: section.id } });
      await prisma.grade.delete({ where: { id: grade.id } });
    }
  });

  it("rejects enrollment when the section belongs to another grade", async () => {
    const school = await prisma.school.findFirstOrThrow();
    const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
    const grade1 = await prisma.grade.findFirstOrThrow({ where: { schoolId: school.id, code: "1" } });
    const grade2 = await prisma.grade.findFirstOrThrow({ where: { schoolId: school.id, code: "2" } });
    const section2 = await prisma.section.findFirstOrThrow({ where: { gradeId: grade2.id, code: "A" } });

    await expect(
      createStudent({
        schoolId: school.id,
        firstName: "Mismatch",
        lastName: "Student",
        email: "mismatch@test.local",
        dateOfBirth: new Date("2019-01-01T00:00:00Z"),
        gender: "MALE",
        guardian: { firstName: "Guardian", lastName: "Mismatch", relation: "GUARDIAN" },
        academicYearId: year.id,
        gradeId: grade1.id,
        sectionId: section2.id,
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("promotes a student into a new academic year", async () => {
    const school = await prisma.school.findFirstOrThrow();
    const amina = await prisma.student.findFirstOrThrow({
      where: { schoolId: school.id, email: "amina.yusuf@students.school.test" },
    });
    const currentYear = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
    const targetYear = await createAcademicYear({
      schoolId: school.id,
      name: "2027/2028",
      startDate: new Date("2027-09-01T00:00:00Z"),
      endDate: new Date("2028-06-30T00:00:00Z"),
      current: false,
    });
    const grade = await prisma.grade.findFirstOrThrow({ where: { schoolId: school.id, code: "2" } });
    const section = await prisma.section.findFirstOrThrow({ where: { gradeId: grade.id, code: "A" } });

    try {
      const result = await promoteStudent({
        schoolId: school.id,
        studentId: amina.id,
        toAcademicYearId: targetYear.id,
        gradeId: grade.id,
        sectionId: section.id,
      });

      expect(result.status).toBe("ACTIVE");

      const oldEnrollment = await prisma.enrollment.findFirst({
        where: { studentId: amina.id, academicYearId: currentYear.id },
      });
      expect(oldEnrollment?.status).toBe("COMPLETED");

      const newEnrollment = await prisma.enrollment.findFirst({
        where: { studentId: amina.id, academicYearId: targetYear.id },
      });
      expect(newEnrollment?.status).toBe("ACTIVE");
    } finally {
      await prisma.enrollment.deleteMany({ where: { studentId: amina.id, academicYearId: targetYear.id } });
      await prisma.academicYear.delete({ where: { id: targetYear.id } });
    }
  });

  it("creates and assigns teachers", async () => {
    const school = await prisma.school.findFirstOrThrow();
    const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
    const subject = await prisma.subject.findFirstOrThrow({ where: { schoolId: school.id, code: "MATH" } });
    const grade = await prisma.grade.findFirstOrThrow({ where: { schoolId: school.id, code: "1" } });
    const section = await prisma.section.findFirstOrThrow({ where: { gradeId: grade.id, code: "A" } });

    const teacher = await createTeacher({
      schoolId: school.id,
      employeeNumber: "TCH-TEST",
      firstName: "Test",
      lastName: "Teacher",
    });

    const assignment = await assignTeacher({
      schoolId: school.id,
      teacherId: teacher.id,
      subjectId: subject.id,
      gradeId: grade.id,
      sectionId: section.id,
      academicYearId: year.id,
    });

    expect(assignment.teacherId).toBe(teacher.id);

    await expect(
      assignTeacher({
        schoolId: school.id,
        teacherId: teacher.id,
        subjectId: subject.id,
        gradeId: grade.id,
        sectionId: section.id,
        academicYearId: year.id,
      }),
    ).rejects.toBeInstanceOf(ConflictError);

    await expect(
      assignTeacher({
        schoolId: school.id,
        teacherId: teacher.id,
        subjectId: subject.id,
        gradeId: grade.id,
        sectionId: (await prisma.section.findFirstOrThrow({ where: { gradeId: (await prisma.grade.findFirstOrThrow({ where: { schoolId: school.id, code: "2" } })).id, code: "A" } })).id,
        academicYearId: year.id,
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    await prisma.teacherAssignment.delete({ where: { id: assignment.id } });
    await prisma.teacher.delete({ where: { id: teacher.id } });
  });

  it("creates academic structure entities", async () => {
    const school = await prisma.school.findFirstOrThrow();
    const grade = await createGrade({ schoolId: school.id, code: "7", name: "Grade 7", level: 7 });
    const section = await createSection({ schoolId: school.id, gradeId: grade.id, code: "A", capacity: 20 });
    const subject = await createSubject({ schoolId: school.id, code: "ART", name: "Art" });
    const year = await createAcademicYear({
      schoolId: school.id,
      name: "2030/2031",
      startDate: new Date("2030-09-01T00:00:00Z"),
      endDate: new Date("2031-06-30T00:00:00Z"),
      current: false,
    });

    expect(section.gradeId).toBe(grade.id);
    expect(subject.code).toBe("ART");
    expect(year.name).toBe("2030/2031");

    await prisma.subject.delete({ where: { id: subject.id } });
    await prisma.section.delete({ where: { id: section.id } });
    await prisma.grade.delete({ where: { id: grade.id } });
    await prisma.academicYear.delete({ where: { id: year.id } });
  });

  describe("assessment services", () => {
    it("creates a student assessment record", async () => {
      const school = await prisma.school.findFirstOrThrow();
      const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
      const term = await prisma.term.findFirstOrThrow({ where: { academicYearId: year.id, sequence: 1 } });
      const student = await prisma.student.findFirstOrThrow({ where: { schoolId: school.id, email: "amina.yusuf@students.school.test" } });
      const subject = await prisma.subject.findFirstOrThrow({ where: { schoolId: school.id, code: "MATH" } });

      const assessment = await createAssessment({
        schoolId: school.id,
        studentId: student.id,
        subjectId: subject.id,
        termId: term.id,
        academicYearId: year.id,
        score: 85,
        maxScore: 100,
        letterGrade: "B",
        comments: "Good progress.",
      });

      expect(assessment.id).toBeDefined();
      expect(assessment.score).toBe(85);
      expect(assessment.maxScore).toBe(100);
      expect(assessment.letterGrade).toBe("B");
      expect(assessment.studentName).toBe("Amina Yusuf");
      expect(assessment.subjectCode).toBe("MATH");
      expect(assessment.termName).toBe("Term 1");

      await prisma.studentAssessment.delete({ where: { id: assessment.id } });
    });

    it("rejects duplicate assessment for same student, subject, term and year", async () => {
      const school = await prisma.school.findFirstOrThrow();
      const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
      const term = await prisma.term.findFirstOrThrow({ where: { academicYearId: year.id, sequence: 1 } });
      const student = await prisma.student.findFirstOrThrow({ where: { schoolId: school.id, email: "kwame.mensah@students.school.test" } });
      const subject = await prisma.subject.findFirstOrThrow({ where: { schoolId: school.id, code: "ENG" } });

      await createAssessment({
        schoolId: school.id,
        studentId: student.id,
        subjectId: subject.id,
        termId: term.id,
        academicYearId: year.id,
        score: 70,
        maxScore: 100,
      });

      await expect(
        createAssessment({
          schoolId: school.id,
          studentId: student.id,
          subjectId: subject.id,
          termId: term.id,
          academicYearId: year.id,
          score: 80,
          maxScore: 100,
        }),
      ).rejects.toBeInstanceOf(ConflictError);

      await prisma.studentAssessment.deleteMany({
        where: { studentId: student.id, subjectId: subject.id, termId: term.id, academicYearId: year.id },
      });
    });

    it("rejects score exceeding maxScore", async () => {
      const school = await prisma.school.findFirstOrThrow();
      const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
      const term = await prisma.term.findFirstOrThrow({ where: { academicYearId: year.id, sequence: 1 } });
      const student = await prisma.student.findFirstOrThrow({ where: { schoolId: school.id, email: "sofia.rossi@students.school.test" } });
      const subject = await prisma.subject.findFirstOrThrow({ where: { schoolId: school.id, code: "SCI" } });

      await expect(
        createAssessment({
          schoolId: school.id,
          studentId: student.id,
          subjectId: subject.id,
          termId: term.id,
          academicYearId: year.id,
          score: 101,
          maxScore: 100,
        }),
      ).rejects.toBeInstanceOf(ValidationError);
    });

    it("retrieves assessments with filters", async () => {
      const school = await prisma.school.findFirstOrThrow();
      const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
      const term = await prisma.term.findFirstOrThrow({ where: { academicYearId: year.id, sequence: 1 } });
      const student = await prisma.student.findFirstOrThrow({ where: { schoolId: school.id } });
      const subject = await prisma.subject.findFirstOrThrow({ where: { schoolId: school.id } });

      await createAssessment({
        schoolId: school.id,
        studentId: student.id,
        subjectId: subject.id,
        termId: term.id,
        academicYearId: year.id,
        score: 90,
        maxScore: 100,
      });

      const filtered = await getAssessments(school.id, { studentId: student.id });
      expect(filtered.length).toBeGreaterThanOrEqual(1);
      expect(filtered[0].studentId).toBe(student.id);

      const bySubject = await getAssessments(school.id, { subjectId: subject.id });
      expect(bySubject.length).toBeGreaterThanOrEqual(1);

      await prisma.studentAssessment.deleteMany({
        where: { studentId: student.id, subjectId: subject.id, termId: term.id, academicYearId: year.id },
      });
    });

    it("updates an assessment", async () => {
      const school = await prisma.school.findFirstOrThrow();
      const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
      const term = await prisma.term.findFirstOrThrow({ where: { academicYearId: year.id, sequence: 1 } });
      const student = await prisma.student.findFirstOrThrow({ where: { schoolId: school.id } });
      const subject = await prisma.subject.findFirstOrThrow({ where: { schoolId: school.id } });

      const created = await createAssessment({
        schoolId: school.id,
        studentId: student.id,
        subjectId: subject.id,
        termId: term.id,
        academicYearId: year.id,
        score: 75,
        maxScore: 100,
      });

      const updated = await updateAssessment(created.id, {
        schoolId: school.id,
        score: 88,
        maxScore: 100,
        letterGrade: "A",
      });

      expect(updated.score).toBe(88);
      expect(updated.letterGrade).toBe("A");

      const byId = await getAssessmentById(school.id, created.id);
      expect(byId?.score.toNumber()).toBe(88);
      expect(byId?.letterGrade).toBe("A");

      await prisma.studentAssessment.delete({ where: { id: created.id } });
    });

    it("deletes an assessment", async () => {
      const school = await prisma.school.findFirstOrThrow();
      const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
      const term = await prisma.term.findFirstOrThrow({ where: { academicYearId: year.id, sequence: 1 } });
      const student = await prisma.student.findFirstOrThrow({ where: { schoolId: school.id } });
      const subject = await prisma.subject.findFirstOrThrow({ where: { schoolId: school.id } });

      const created = await createAssessment({
        schoolId: school.id,
        studentId: student.id,
        subjectId: subject.id,
        termId: term.id,
        academicYearId: year.id,
        score: 60,
        maxScore: 100,
      });

      await deleteAssessment(created.id, school.id);

      const byId = await getAssessmentById(school.id, created.id);
      expect(byId).toBeNull();
    });

    it("rejects term not belonging to academic year", async () => {
      const school = await prisma.school.findFirstOrThrow();
      const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
      const otherYear = await createAcademicYear({
        schoolId: school.id,
        name: "2099/2100",
        startDate: new Date("2099-09-01T00:00:00Z"),
        endDate: new Date("2100-06-30T00:00:00Z"),
        current: false,
      });
      await prisma.term.create({
        data: {
          schoolId: school.id,
          academicYearId: otherYear.id,
          name: "Term 1",
          sequence: 1,
          startDate: new Date("2099-09-01T00:00:00Z"),
          endDate: new Date("2099-12-15T00:00:00Z"),
        },
      });
      const term = await prisma.term.findFirstOrThrow({ where: { academicYearId: otherYear.id } });
      const student = await prisma.student.findFirstOrThrow({ where: { schoolId: school.id } });
      const subject = await prisma.subject.findFirstOrThrow({ where: { schoolId: school.id } });

      await expect(
        createAssessment({
          schoolId: school.id,
          studentId: student.id,
          subjectId: subject.id,
          termId: term.id,
          academicYearId: year.id,
          score: 50,
          maxScore: 100,
        }),
      ).rejects.toBeInstanceOf(ValidationError);

    await prisma.academicYear.delete({ where: { id: otherYear.id } });
    });
  });

  describe("fee services", () => {
    it("creates a fee structure", async () => {
      const school = await prisma.school.findFirstOrThrow();
      const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
      const grade = await prisma.grade.findFirstOrThrow({ where: { schoolId: school.id, code: "1" } });

      const fs = await createFeeStructure({
        schoolId: school.id,
        name: "Tuition Fee",
        description: "Annual tuition",
        amount: 500,
        gradeId: grade.id,
        academicYearId: year.id,
        isRecurring: true,
        isActive: true,
      });

      expect(fs.id).toBeDefined();
      expect(fs.name).toBe("Tuition Fee");
      expect(fs.amount).toBe(500);
      expect(fs.gradeCode).toBe("1");

      await prisma.feeStructure.delete({ where: { id: fs.id } });
    });

    it("creates an invoice for a student", async () => {
      const school = await prisma.school.findFirstOrThrow();
      const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
      const student = await prisma.student.findFirstOrThrow({ where: { schoolId: school.id, email: "amina.yusuf@students.school.test" } });
      const fs = await createFeeStructure({
        schoolId: school.id,
        name: "Test Fee",
        amount: 300,
        academicYearId: year.id,
      });

      const invoice = await createInvoice({
        schoolId: school.id,
        studentId: student.id,
        feeStructureId: fs.id,
        academicYearId: year.id,
        totalAmount: 300,
      });

      expect(invoice.id).toBeDefined();
      expect(invoice.studentName).toBe("Amina Yusuf");
      expect(invoice.totalAmount).toBe(300);
      expect(invoice.paidAmount).toBe(0);
      expect(invoice.status).toBe("DRAFT");

      await prisma.studentInvoice.delete({ where: { id: invoice.id } });
      await prisma.feeStructure.delete({ where: { id: fs.id } });
    });

    it("issues an invoice", async () => {
      const school = await prisma.school.findFirstOrThrow();
      const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
      const student = await prisma.student.findFirstOrThrow({ where: { schoolId: school.id } });
      const fs = await createFeeStructure({
        schoolId: school.id,
        name: "Issue Test Fee",
        amount: 200,
        academicYearId: year.id,
      });

      const invoice = await createInvoice({
        schoolId: school.id,
        studentId: student.id,
        feeStructureId: fs.id,
        academicYearId: year.id,
        totalAmount: 200,
      });

      const issued = await issueInvoice(invoice.id, school.id);
      expect(issued.status).toBe("ISSUED");
      expect(issued.issuedAt).toBeTruthy();

      await prisma.studentInvoice.delete({ where: { id: invoice.id } });
      await prisma.feeStructure.delete({ where: { id: fs.id } });
    });

    it("records a payment and updates invoice status", async () => {
      const school = await prisma.school.findFirstOrThrow();
      const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
      const student = await prisma.student.findFirstOrThrow({ where: { schoolId: school.id } });
      const fs = await createFeeStructure({
        schoolId: school.id,
        name: "Payment Test Fee",
        amount: 400,
        academicYearId: year.id,
      });

      const invoice = await createInvoice({
        schoolId: school.id,
        studentId: student.id,
        feeStructureId: fs.id,
        academicYearId: year.id,
        totalAmount: 400,
      });

      await issueInvoice(invoice.id, school.id);

      const payment = await recordPayment({
        schoolId: school.id,
        invoiceId: invoice.id,
        amount: 200,
        method: "CASH",
      });

      expect(payment.id).toBeDefined();
      expect(payment.amount).toBe(200);
      expect(payment.method).toBe("CASH");

      const updated = await getInvoiceById(school.id, invoice.id);
      expect(updated?.paidAmount.toNumber()).toBe(200);
      expect(updated?.status).toBe("PARTIAL");

      // Full payment
      await recordPayment({
        schoolId: school.id,
        invoiceId: invoice.id,
        amount: 200,
        method: "BANK_TRANSFER",
      });

      const fullyPaid = await getInvoiceById(school.id, invoice.id);
      expect(fullyPaid?.paidAmount.toNumber()).toBe(400);
      expect(fullyPaid?.status).toBe("PAID");

      await prisma.payment.deleteMany({ where: { invoiceId: invoice.id } });
      await prisma.studentInvoice.delete({ where: { id: invoice.id } });
      await prisma.feeStructure.delete({ where: { id: fs.id } });
    });

    it("rejects payment exceeding remaining balance", async () => {
      const school = await prisma.school.findFirstOrThrow();
      const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
      const student = await prisma.student.findFirstOrThrow({ where: { schoolId: school.id } });
      const fs = await createFeeStructure({
        schoolId: school.id,
        name: "Overpay Test Fee",
        amount: 100,
        academicYearId: year.id,
      });

      const invoice = await createInvoice({
        schoolId: school.id,
        studentId: student.id,
        feeStructureId: fs.id,
        academicYearId: year.id,
        totalAmount: 100,
      });

      await expect(
        recordPayment({
          schoolId: school.id,
          invoiceId: invoice.id,
          amount: 150,
          method: "CASH",
        }),
      ).rejects.toBeInstanceOf(ValidationError);

      await prisma.studentInvoice.delete({ where: { id: invoice.id } });
      await prisma.feeStructure.delete({ where: { id: fs.id } });
    });

    it("cancels an invoice without payments", async () => {
      const school = await prisma.school.findFirstOrThrow();
      const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
      const student = await prisma.student.findFirstOrThrow({ where: { schoolId: school.id } });
      const fs = await createFeeStructure({
        schoolId: school.id,
        name: "Cancel Test Fee",
        amount: 100,
        academicYearId: year.id,
      });

      const invoice = await createInvoice({
        schoolId: school.id,
        studentId: student.id,
        feeStructureId: fs.id,
        academicYearId: year.id,
        totalAmount: 100,
      });

      const cancelled = await cancelInvoice(invoice.id, school.id);
      expect(cancelled.status).toBe("CANCELLED");

      await prisma.studentInvoice.delete({ where: { id: invoice.id } });
      await prisma.feeStructure.delete({ where: { id: fs.id } });
    });

    it("rejects cancelling invoice with payments", async () => {
      const school = await prisma.school.findFirstOrThrow();
      const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
      const student = await prisma.student.findFirstOrThrow({ where: { schoolId: school.id } });
      const fs = await createFeeStructure({
        schoolId: school.id,
        name: "Cancel Block Test Fee",
        amount: 100,
        academicYearId: year.id,
      });

      const invoice = await createInvoice({
        schoolId: school.id,
        studentId: student.id,
        feeStructureId: fs.id,
        academicYearId: year.id,
        totalAmount: 100,
      });

      await recordPayment({
        schoolId: school.id,
        invoiceId: invoice.id,
        amount: 50,
        method: "CASH",
      });

      await expect(cancelInvoice(invoice.id, school.id)).rejects.toBeInstanceOf(ValidationError);

      await prisma.payment.deleteMany({ where: { invoiceId: invoice.id } });
      await prisma.studentInvoice.delete({ where: { id: invoice.id } });
      await prisma.feeStructure.delete({ where: { id: fs.id } });
    });

    it("deletes a fee structure", async () => {
      const school = await prisma.school.findFirstOrThrow();
      const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });

      const fs = await createFeeStructure({
        schoolId: school.id,
        name: "Delete Test Fee",
        amount: 50,
        academicYearId: year.id,
      });

      await deleteFeeStructure(fs.id, school.id);

      const found = await prisma.feeStructure.findFirst({ where: { id: fs.id } });
      expect(found).toBeNull();
    });

    it("deletes an invoice without payments", async () => {
      const school = await prisma.school.findFirstOrThrow();
      const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
      const student = await prisma.student.findFirstOrThrow({ where: { schoolId: school.id } });
      const fs = await createFeeStructure({
        schoolId: school.id,
        name: "Delete Invoice Test Fee",
        amount: 100,
        academicYearId: year.id,
      });

      const invoice = await createInvoice({
        schoolId: school.id,
        studentId: student.id,
        feeStructureId: fs.id,
        academicYearId: year.id,
        totalAmount: 100,
      });

      await deleteInvoice(invoice.id, school.id);

      const found = await prisma.studentInvoice.findFirst({ where: { id: invoice.id } });
      expect(found).toBeNull();

      await prisma.feeStructure.delete({ where: { id: fs.id } });
    });

    it("retrieves fee structures and invoices with filters", async () => {
      const school = await prisma.school.findFirstOrThrow();
      const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });

      const structures = await getFeeStructures(school.id, { academicYearId: year.id });
      expect(Array.isArray(structures)).toBe(true);

      const invoices = await getInvoices(school.id, { academicYearId: year.id });
      expect(Array.isArray(invoices)).toBe(true);
    });

    it("rejects invalid student", async () => {
      const school = await prisma.school.findFirstOrThrow();
      const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
      const fs = await createFeeStructure({
        schoolId: school.id,
        name: "Invalid Student Fee",
        amount: 100,
        academicYearId: year.id,
      });

      await expect(
        createInvoice({
          schoolId: school.id,
          studentId: "00000000-0000-0000-0000-000000000000",
          feeStructureId: fs.id,
          academicYearId: year.id,
          totalAmount: 100,
        }),
      ).rejects.toBeInstanceOf(ValidationError);

      await prisma.feeStructure.delete({ where: { id: fs.id } });
    });

    it("rejects invalid fee structure", async () => {
      const school = await prisma.school.findFirstOrThrow();
      const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
      const student = await prisma.student.findFirstOrThrow({ where: { schoolId: school.id } });

      await expect(
        createInvoice({
          schoolId: school.id,
          studentId: student.id,
          feeStructureId: "00000000-0000-0000-0000-000000000000",
          academicYearId: year.id,
          totalAmount: 100,
        }),
      ).rejects.toBeInstanceOf(ValidationError);
    });

    it("rejects term not belonging to academic year", async () => {
      const school = await prisma.school.findFirstOrThrow();
      const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
      const otherYear = await createAcademicYear({
        schoolId: school.id,
        name: "2099/2100",
        startDate: new Date("2099-09-01T00:00:00Z"),
        endDate: new Date("2100-06-30T00:00:00Z"),
        current: false,
      });
      await prisma.term.create({
        data: {
          schoolId: school.id,
          academicYearId: otherYear.id,
          name: "Term 1",
          sequence: 1,
          startDate: new Date("2099-09-01T00:00:00Z"),
          endDate: new Date("2099-12-15T00:00:00Z"),
        },
      });
      const term = await prisma.term.findFirstOrThrow({ where: { academicYearId: otherYear.id } });
      const student = await prisma.student.findFirstOrThrow({ where: { schoolId: school.id } });
      const fs = await createFeeStructure({
        schoolId: school.id,
        name: "Term Mismatch Fee",
        amount: 100,
        academicYearId: year.id,
      });

      await expect(
        createInvoice({
          schoolId: school.id,
          studentId: student.id,
          feeStructureId: fs.id,
          academicYearId: year.id,
          termId: term.id,
          totalAmount: 100,
        }),
      ).rejects.toBeInstanceOf(ValidationError);

      await prisma.feeStructure.delete({ where: { id: fs.id } });
      await prisma.academicYear.delete({ where: { id: otherYear.id } });
    });

  });

  describe("attendance services", () => {
    it("creates an attendance record", async () => {
      const school = await prisma.school.findFirstOrThrow();
      const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
      const student = await prisma.student.findFirstOrThrow({ where: { schoolId: school.id, email: "amina.yusuf@students.school.test" } });

      const record = await createAttendance({
        schoolId: school.id,
        studentId: student.id,
        academicYearId: year.id,
        date: new Date("2026-12-24T00:00:00Z"),
        status: "PRESENT",
        notes: "On time.",
      });

      expect(record.id).toBeDefined();
      expect(record.status).toBe("PRESENT");
      expect(record.studentName).toBe("Amina Yusuf");
      expect(record.date).toEqual(new Date("2026-12-24T00:00:00Z"));

      await prisma.attendance.delete({ where: { id: record.id } });
    });

    it("rejects duplicate attendance for same student and date", async () => {
      const school = await prisma.school.findFirstOrThrow();
      const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
      const student = await prisma.student.findFirstOrThrow({ where: { schoolId: school.id, email: "kwame.mensah@students.school.test" } });

      await createAttendance({
        schoolId: school.id,
        studentId: student.id,
        academicYearId: year.id,
        date: new Date("2026-12-25T00:00:00Z"),
        status: "PRESENT",
      });

      await expect(
        createAttendance({
          schoolId: school.id,
          studentId: student.id,
          academicYearId: year.id,
          date: new Date("2026-12-25T00:00:00Z"),
          status: "ABSENT",
        }),
      ).rejects.toBeInstanceOf(ConflictError);

      await prisma.attendance.deleteMany({
        where: { studentId: student.id, date: new Date("2026-12-25T00:00:00Z") },
      });
    });

    it("retrieves attendance with filters", async () => {
      const school = await prisma.school.findFirstOrThrow();
      const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
      const student = await prisma.student.findFirstOrThrow({ where: { schoolId: school.id } });

      await createAttendance({
        schoolId: school.id,
        studentId: student.id,
        academicYearId: year.id,
        date: new Date("2026-12-26T00:00:00Z"),
        status: "LATE",
      });

      const filtered = await getAttendance(school.id, { studentId: student.id });
      expect(filtered.length).toBeGreaterThanOrEqual(1);
      expect(filtered[0].studentId).toBe(student.id);

      const byStatus = await getAttendance(school.id, { status: "LATE" });
      expect(byStatus.length).toBeGreaterThanOrEqual(1);

      await prisma.attendance.deleteMany({
        where: { studentId: student.id, date: new Date("2026-12-26T00:00:00Z") },
      });
    });

    it("updates an attendance record", async () => {
      const school = await prisma.school.findFirstOrThrow();
      const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
      const student = await prisma.student.findFirstOrThrow({ where: { schoolId: school.id } });

      const created = await createAttendance({
        schoolId: school.id,
        studentId: student.id,
        academicYearId: year.id,
        date: new Date("2026-12-27T00:00:00Z"),
        status: "PRESENT",
      });

      const updated = await updateAttendance(created.id, {
        schoolId: school.id,
        status: "ABSENT",
        notes: "Was sick.",
      });

      expect(updated.status).toBe("ABSENT");
      expect(updated.notes).toBe("Was sick.");

      const byId = await getAttendanceById(school.id, created.id);
      expect(byId?.status).toBe("ABSENT");

      await prisma.attendance.delete({ where: { id: created.id } });
    });

    it("deletes an attendance record", async () => {
      const school = await prisma.school.findFirstOrThrow();
      const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
      const student = await prisma.student.findFirstOrThrow({ where: { schoolId: school.id } });

      const created = await createAttendance({
        schoolId: school.id,
        studentId: student.id,
        academicYearId: year.id,
        date: new Date("2026-12-28T00:00:00Z"),
        status: "PRESENT",
      });

      await deleteAttendance(created.id, school.id);

      const byId = await getAttendanceById(school.id, created.id);
      expect(byId).toBeNull();
    });

    it("rejects term not belonging to academic year", async () => {
      const school = await prisma.school.findFirstOrThrow();
      const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
      const otherYear = await createAcademicYear({
        schoolId: school.id,
        name: "2099/2100",
        startDate: new Date("2099-09-01T00:00:00Z"),
        endDate: new Date("2100-06-30T00:00:00Z"),
        current: false,
      });
      await prisma.term.create({
        data: {
          schoolId: school.id,
          academicYearId: otherYear.id,
          name: "Term 1",
          sequence: 1,
          startDate: new Date("2099-09-01T00:00:00Z"),
          endDate: new Date("2099-12-15T00:00:00Z"),
        },
      });
      const term = await prisma.term.findFirstOrThrow({ where: { academicYearId: otherYear.id } });
      const student = await prisma.student.findFirstOrThrow({ where: { schoolId: school.id } });

      await expect(
        createAttendance({
          schoolId: school.id,
          studentId: student.id,
          academicYearId: year.id,
          termId: term.id,
          date: new Date("2026-12-29T00:00:00Z"),
          status: "PRESENT",
        }),
      ).rejects.toBeInstanceOf(ValidationError);

      await prisma.academicYear.delete({ where: { id: otherYear.id } });
    });

    it("rejects invalid student", async () => {
      const school = await prisma.school.findFirstOrThrow();
      const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });

      await expect(
        createAttendance({
          schoolId: school.id,
          studentId: "00000000-0000-0000-0000-000000000000",
          academicYearId: year.id,
          date: new Date("2026-12-30T00:00:00Z"),
          status: "PRESENT",
        }),
      ).rejects.toBeInstanceOf(ValidationError);
    });

    it("rejects invalid section", async () => {
      const school = await prisma.school.findFirstOrThrow();
      const year = await prisma.academicYear.findFirstOrThrow({ where: { schoolId: school.id, current: true } });
      const student = await prisma.student.findFirstOrThrow({ where: { schoolId: school.id } });

      await expect(
        createAttendance({
          schoolId: school.id,
          studentId: student.id,
          sectionId: "00000000-0000-0000-0000-000000000000",
          academicYearId: year.id,
          date: new Date("2026-12-31T00:00:00Z"),
          status: "PRESENT",
        }),
      ).rejects.toBeInstanceOf(ValidationError);
    });
  });
});
