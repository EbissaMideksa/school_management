import { describe, expect, it } from "vitest";
import { createUserSchema, loginSchema, schoolProfileSchema } from "@/lib/validation";
import { assessmentSchema, attendanceSchema, feeStructureSchema, invoiceSchema, paymentSchema } from "@/lib/student-validation";

describe("validation schemas", () => {
  it("validates login input", () => {
    expect(loginSchema.safeParse({ email: "Admin@School.Test", password: "Password123!" }).success).toBe(true);
    expect(loginSchema.safeParse({ email: "not-an-email", password: "Password123!" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "admin@school.test", password: "" }).success).toBe(false);
  });

  it("validates user creation input", () => {
    const result = createUserSchema.safeParse({
      firstName: "Ada",
      lastName: "Thompson",
      email: "ada@school.test",
      password: "Password123!",
      phone: "",
      roleCodes: ["school-admin"],
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.roleCodes).toEqual(["school-admin"]);
  });

  it("rejects weak passwords and invalid roles", () => {
    expect(
      createUserSchema.safeParse({
        firstName: "Ada",
        lastName: "Thompson",
        email: "ada@school.test",
        password: "short",
        roleCodes: ["school-admin"],
      }).success,
    ).toBe(false);
    expect(
      createUserSchema.safeParse({
        firstName: "Ada",
        lastName: "Thompson",
        email: "ada@school.test",
        password: "Password123!",
        roleCodes: [],
      }).success,
    ).toBe(false);
  });

  it("validates school profile data", () => {
    const base = {
      name: "Springfield School",
      code: "SIS",
      timezone: "UTC",
      currency: "usd",
    };
    expect(schoolProfileSchema.safeParse(base).success).toBe(true);
    expect(
      schoolProfileSchema.safeParse({ ...base, code: "lowercase" }).success,
    ).toBe(false);
  });

  describe("assessment schema", () => {
    const base = {
      studentId: "550e8400-e29b-41d4-a716-446655440000",
      subjectId: "550e8400-e29b-41d4-a716-446655440001",
      termId: "550e8400-e29b-41d4-a716-446655440002",
      academicYearId: "550e8400-e29b-41d4-a716-446655440003",
      score: 85,
      maxScore: 100,
    };

    it("accepts valid assessment input", () => {
      const result = assessmentSchema.safeParse(base);
      expect(result.success).toBe(true);
      if (result.success) expect(result.data.score).toBe(85);
    });

    it("rejects missing required fields", () => {
      expect(assessmentSchema.safeParse({ ...base, studentId: "" }).success).toBe(false);
      expect(assessmentSchema.safeParse({ ...base, subjectId: "" }).success).toBe(false);
      expect(assessmentSchema.safeParse({ ...base, termId: "" }).success).toBe(false);
      expect(assessmentSchema.safeParse({ ...base, academicYearId: "" }).success).toBe(false);
    });

    it("rejects invalid UUIDs", () => {
      expect(
        assessmentSchema.safeParse({ ...base, studentId: "not-a-uuid" }).success,
      ).toBe(false);
    });

    it("rejects negative scores", () => {
      expect(assessmentSchema.safeParse({ ...base, score: -1 }).success).toBe(false);
    });

    it("rejects maxScore below 1", () => {
      expect(assessmentSchema.safeParse({ ...base, maxScore: 0 }).success).toBe(false);
    });

    it("rejects score exceeding maxScore", () => {
      expect(
        assessmentSchema.safeParse({ ...base, score: 101, maxScore: 100 }).success,
      ).toBe(false);
    });

    it("accepts score equal to maxScore", () => {
      expect(
        assessmentSchema.safeParse({ ...base, score: 100, maxScore: 100 }).success,
      ).toBe(true);
    });

    it("accepts optional letterGrade and comments", () => {
      const result = assessmentSchema.safeParse({
        ...base,
        letterGrade: "A",
        comments: "Excellent work.",
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.letterGrade).toBe("A");
        expect(result.data.comments).toBe("Excellent work.");
      }
    });

    it("accepts empty string letterGrade and comments", () => {
      const result = assessmentSchema.safeParse({
        ...base,
        letterGrade: "",
        comments: "",
      });
      expect(result.success).toBe(true);
    });
  });

  describe("attendance schema", () => {
    const base = {
      studentId: "550e8400-e29b-41d4-a716-446655440000",
      academicYearId: "550e8400-e29b-41d4-a716-446655440001",
      date: "2026-12-24",
      status: "PRESENT" as const,
    };

    it("accepts valid attendance input", () => {
      const result = attendanceSchema.safeParse(base);
      expect(result.success).toBe(true);
    });

    it("rejects missing required fields", () => {
      expect(attendanceSchema.safeParse({ ...base, studentId: "" }).success).toBe(false);
      expect(attendanceSchema.safeParse({ ...base, academicYearId: "" }).success).toBe(false);
      expect(attendanceSchema.safeParse({ ...base, date: "" }).success).toBe(false);
      expect(attendanceSchema.safeParse({ ...base, status: "" }).success).toBe(false);
    });

    it("rejects invalid student UUID", () => {
      expect(attendanceSchema.safeParse({ ...base, studentId: "not-a-uuid" }).success).toBe(false);
    });

    it("rejects invalid status", () => {
      expect(attendanceSchema.safeParse({ ...base, status: "INVALID" }).success).toBe(false);
    });

    it("accepts all valid statuses", () => {
      for (const status of ["PRESENT", "ABSENT", "LATE", "EXCUSED"]) {
        expect(attendanceSchema.safeParse({ ...base, status }).success).toBe(true);
      }
    });

    it("accepts optional sectionId, termId, and notes", () => {
      const result = attendanceSchema.safeParse({
        ...base,
        sectionId: "550e8400-e29b-41d4-a716-446655440002",
        termId: "550e8400-e29b-41d4-a716-446655440003",
        notes: "Arrived late.",
      });
      expect(result.success).toBe(true);
    });

    it("accepts empty sectionId and termId", () => {
      const result = attendanceSchema.safeParse({
        ...base,
        sectionId: "",
        termId: "",
      });
      expect(result.success).toBe(true);
    });

    describe("fee structure schema", () => {
      const base = {
        name: "Tuition Fee",
        amount: 500,
        academicYearId: "550e8400-e29b-41d4-a716-446655440000",
      };

      it("accepts valid fee structure input", () => {
        const result = feeStructureSchema.safeParse(base);
        expect(result.success).toBe(true);
      });

      it("rejects missing name", () => {
        expect(feeStructureSchema.safeParse({ ...base, name: "" }).success).toBe(false);
      });

      it("rejects negative amount", () => {
        expect(feeStructureSchema.safeParse({ ...base, amount: -1 }).success).toBe(false);
      });

      it("accepts optional fields", () => {
        const result = feeStructureSchema.safeParse({
          ...base,
          description: "Annual tuition",
          gradeId: "550e8400-e29b-41d4-a716-446655440001",
          termId: "550e8400-e29b-41d4-a716-446655440002",
          isRecurring: true,
          isActive: true,
        });
        expect(result.success).toBe(true);
      });
    });

    describe("invoice schema", () => {
      const base = {
        studentId: "550e8400-e29b-41d4-a716-446655440000",
        feeStructureId: "550e8400-e29b-41d4-a716-446655440001",
        academicYearId: "550e8400-e29b-41d4-a716-446655440002",
        totalAmount: 500,
      };

      it("accepts valid invoice input", () => {
        const result = invoiceSchema.safeParse(base);
        expect(result.success).toBe(true);
      });

      it("rejects missing required fields", () => {
        expect(invoiceSchema.safeParse({ ...base, studentId: "" }).success).toBe(false);
        expect(invoiceSchema.safeParse({ ...base, feeStructureId: "" }).success).toBe(false);
        expect(invoiceSchema.safeParse({ ...base, academicYearId: "" }).success).toBe(false);
      });

      it("rejects negative totalAmount", () => {
        expect(invoiceSchema.safeParse({ ...base, totalAmount: -1 }).success).toBe(false);
      });
    });

    describe("payment schema", () => {
      const base = {
        invoiceId: "550e8400-e29b-41d4-a716-446655440000",
        amount: 100,
        method: "CASH" as const,
      };

      it("accepts valid payment input", () => {
        const result = paymentSchema.safeParse(base);
        expect(result.success).toBe(true);
      });

      it("rejects missing invoiceId", () => {
        expect(paymentSchema.safeParse({ ...base, invoiceId: "" }).success).toBe(false);
      });

      it("rejects zero amount", () => {
        expect(paymentSchema.safeParse({ ...base, amount: 0 }).success).toBe(false);
      });

      it("rejects negative amount", () => {
        expect(paymentSchema.safeParse({ ...base, amount: -1 }).success).toBe(false);
      });

      it("rejects invalid method", () => {
        expect(paymentSchema.safeParse({ ...base, method: "BITCOIN" }).success).toBe(false);
      });

      it("accepts all valid methods", () => {
        for (const method of ["CASH", "BANK_TRANSFER", "MOBILE_MONEY", "CARD", "CHEQUE"]) {
          expect(paymentSchema.safeParse({ ...base, method }).success).toBe(true);
        }
      });
    });
  });
});