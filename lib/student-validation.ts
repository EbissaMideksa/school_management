import { z } from "zod";

const optionalEmail = z
  .string()
  .trim()
  .email("Enter a valid email address.")
  .nullable()
  .optional()
  .or(z.literal(""));

const optionalPhone = z.string().trim().max(40).optional().or(z.literal(""));

const dateString = z.string().trim().min(1, "Date is required.");

export const studentSchema = z.object({
  firstName: z.string().trim().min(2, "First name is required.").max(80),
  lastName: z.string().trim().min(2, "Last name is required.").max(80),
  email: optionalEmail,
  phone: optionalPhone,
  dateOfBirth: dateString,
  gender: z.enum(["MALE", "FEMALE", "OTHER"]),
  address: z.string().trim().max(500).optional().or(z.literal("")),
  guardianFirstName: z.string().trim().min(2, "Guardian first name is required.").max(80),
  guardianLastName: z.string().trim().min(2, "Guardian last name is required.").max(80),
  guardianEmail: optionalEmail,
  guardianPhone: optionalPhone,
  guardianRelation: z.string().trim().min(2).max(40).default("GUARDIAN"),
  academicYearId: z.string().uuid(),
  gradeId: z.string().uuid(),
  sectionId: z.string().uuid(),
});

export const teacherSchema = z.object({
  employeeNumber: z.string().trim().min(2, "Employee number is required.").max(40),
  firstName: z.string().trim().min(2, "First name is required.").max(80),
  lastName: z.string().trim().min(2, "Last name is required.").max(80),
  email: optionalEmail,
  phone: optionalPhone,
  qualification: z.string().trim().max(200).optional().or(z.literal("")),
  specialization: z.string().trim().max(200).optional().or(z.literal("")),
  hireDate: z.string().trim().optional().or(z.literal("")),
  status: z.enum(["ACTIVE", "INACTIVE", "LEAVE"]),
});

export const teacherAssignmentSchema = z.object({
  teacherId: z.string().uuid(),
  subjectId: z.string().uuid(),
  gradeId: z.string().uuid(),
  sectionId: z.string().uuid(),
  academicYearId: z.string().uuid(),
});

export const academicYearSchema = z.object({
  name: z.string().trim().min(3, "Academic year name is required.").max(40),
  startDate: dateString,
  endDate: dateString,
  current: z.boolean().optional().default(false),
});

export const gradeSchema = z.object({
  code: z.string().trim().min(1, "Grade code is required.").max(20),
  name: z.string().trim().min(1, "Grade name is required.").max(80),
  level: z.coerce.number().int().min(1).max(36).optional(),
});

export const sectionSchema = z.object({
  gradeId: z.string().uuid(),
  code: z.string().trim().min(1, "Section code is required.").max(20),
  name: z.string().trim().max(80).optional().or(z.literal("")),
  capacity: z.coerce.number().int().min(1).max(1000).optional(),
});

export const subjectSchema = z.object({
  code: z.string().trim().min(1, "Subject code is required.").max(30),
  name: z.string().trim().min(1, "Subject name is required.").max(120),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  isActive: z.boolean().optional().default(true),
});

export const assessmentSchema = z.object({
  studentId: z.string().uuid("Invalid student."),
  subjectId: z.string().uuid("Invalid subject."),
  termId: z.string().uuid("Invalid term."),
  academicYearId: z.string().uuid("Invalid academic year."),
  score: z.coerce.number().min(0, "Score cannot be negative."),
  maxScore: z.coerce.number().min(1, "Max score must be at least 1."),
  letterGrade: z.string().trim().max(10).optional().or(z.literal("")),
  comments: z.string().trim().max(1000).optional().or(z.literal("")),
}).refine(
  (data) => data.score <= data.maxScore,
  { message: "Score cannot exceed max score.", path: ["score"] },
);

export const attendanceSchema = z.object({
  studentId: z.string().uuid("Invalid student."),
  sectionId: z.string().uuid("Invalid section.").optional().or(z.literal("")),
  academicYearId: z.string().uuid("Invalid academic year."),
  termId: z.string().uuid("Invalid term.").optional().or(z.literal("")),
  date: z.string().trim().min(1, "Date is required."),
  status: z.enum(["PRESENT", "ABSENT", "LATE", "EXCUSED"]),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const feeStructureSchema = z.object({
  name: z.string().trim().min(2, "Fee name is required.").max(120),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  amount: z.coerce.number().min(0, "Amount cannot be negative."),
  gradeId: z.string().uuid("Invalid grade.").optional().or(z.literal("")),
  academicYearId: z.string().uuid("Invalid academic year."),
  termId: z.string().uuid("Invalid term.").optional().or(z.literal("")),
  isRecurring: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
});

export const invoiceSchema = z.object({
  studentId: z.string().uuid("Invalid student."),
  feeStructureId: z.string().uuid("Invalid fee structure."),
  academicYearId: z.string().uuid("Invalid academic year."),
  termId: z.string().uuid("Invalid term.").optional().or(z.literal("")),
  totalAmount: z.coerce.number().min(0, "Total amount cannot be negative."),
  dueDate: z.string().trim().optional().or(z.literal("")),
});

export const paymentSchema = z.object({
  invoiceId: z.string().uuid("Invalid invoice."),
  amount: z.coerce.number().min(0.01, "Payment amount must be greater than zero."),
  method: z.enum(["CASH", "BANK_TRANSFER", "MOBILE_MONEY", "CARD", "CHEQUE"]),
  reference: z.string().trim().max(120).optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

