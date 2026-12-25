import type { PrismaClient } from "@prisma/client";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ConflictError, ValidationError } from "@/lib/services/errors";

export type CreateFeeStructureInput = {
  schoolId: string;
  name: string;
  description?: string | null;
  amount: number;
  gradeId?: string | null;
  academicYearId: string;
  termId?: string | null;
  isRecurring?: boolean;
  isActive?: boolean;
};

export type FeeStructureRecord = {
  id: string;
  schoolId: string;
  name: string;
  description: string | null;
  amount: number;
  gradeId: string | null;
  gradeCode: string | null;
  academicYearId: string;
  academicYearName: string;
  termId: string | null;
  termName: string | null;
  isRecurring: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export async function createFeeStructure(
  input: CreateFeeStructureInput,
  db: PrismaClient = prisma,
): Promise<FeeStructureRecord> {
  const [academicYear, grade, term] = await Promise.all([
    db.academicYear.findFirst({
      where: { id: input.academicYearId, schoolId: input.schoolId },
      select: { id: true, name: true },
    }),
    input.gradeId
      ? db.grade.findFirst({
          where: { id: input.gradeId, schoolId: input.schoolId },
          select: { id: true, code: true },
        })
      : null,
    input.termId
      ? db.term.findFirst({
          where: { id: input.termId, schoolId: input.schoolId },
          select: { id: true, name: true, academicYearId: true },
        })
      : null,
  ]);

  if (!academicYear) throw new ValidationError("Invalid academic year.");
  if (input.gradeId && !grade) throw new ValidationError("Invalid grade.");
  if (input.termId && !term) throw new ValidationError("Invalid term.");
  if (term && term.academicYearId !== input.academicYearId) {
    throw new ValidationError("The selected term does not belong to the selected academic year.");
  }

  try {
    const feeStructure = await db.feeStructure.create({
      data: {
        schoolId: input.schoolId,
        name: input.name.trim(),
        description: input.description?.trim() || null,
        amount: new Prisma.Decimal(input.amount),
        gradeId: input.gradeId ?? null,
        academicYearId: input.academicYearId,
        termId: input.termId ?? null,
        isRecurring: input.isRecurring ?? false,
        isActive: input.isActive ?? true,
      },
    });

    return {
      id: feeStructure.id,
      schoolId: feeStructure.schoolId,
      name: feeStructure.name,
      description: feeStructure.description,
      amount: feeStructure.amount.toNumber(),
      gradeId: feeStructure.gradeId,
      gradeCode: grade?.code ?? null,
      academicYearId: feeStructure.academicYearId,
      academicYearName: academicYear.name,
      termId: feeStructure.termId,
      termName: term?.name ?? null,
      isRecurring: feeStructure.isRecurring,
      isActive: feeStructure.isActive,
      createdAt: feeStructure.createdAt,
      updatedAt: feeStructure.updatedAt,
    };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ConflictError("A fee structure with that name already exists.");
    }
    throw error;
  }
}

export type CreateInvoiceInput = {
  schoolId: string;
  studentId: string;
  feeStructureId: string;
  academicYearId: string;
  termId?: string | null;
  totalAmount: number;
  dueDate?: Date | null;
};

export type InvoiceRecord = {
  id: string;
  schoolId: string;
  studentId: string;
  studentName: string;
  studentNumber: string;
  feeStructureId: string;
  feeStructureName: string;
  academicYearId: string;
  academicYearName: string;
  termId: string | null;
  termName: string | null;
  totalAmount: number;
  paidAmount: number;
  status: string;
  dueDate: Date | null;
  issuedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export async function createInvoice(
  input: CreateInvoiceInput,
  db: PrismaClient = prisma,
): Promise<InvoiceRecord> {
  const [student, feeStructure, academicYear, term] = await Promise.all([
    db.student.findFirst({
      where: { id: input.studentId, schoolId: input.schoolId },
      select: { id: true, firstName: true, lastName: true, studentNumber: true },
    }),
    db.feeStructure.findFirst({
      where: { id: input.feeStructureId, schoolId: input.schoolId },
      select: { id: true, name: true },
    }),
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
  if (!feeStructure) throw new ValidationError("Invalid fee structure.");
  if (!academicYear) throw new ValidationError("Invalid academic year.");
  if (input.termId && !term) throw new ValidationError("Invalid term.");
  if (term && term.academicYearId !== input.academicYearId) {
    throw new ValidationError("The selected term does not belong to the selected academic year.");
  }

  try {
    const invoice = await db.studentInvoice.create({
      data: {
        schoolId: input.schoolId,
        studentId: input.studentId,
        feeStructureId: input.feeStructureId,
        academicYearId: input.academicYearId,
        termId: input.termId ?? null,
        totalAmount: new Prisma.Decimal(input.totalAmount),
        paidAmount: new Prisma.Decimal(0),
        status: "DRAFT",
        dueDate: input.dueDate ?? null,
      },
    });

    return {
      id: invoice.id,
      schoolId: invoice.schoolId,
      studentId: invoice.studentId,
      studentName: `${student.firstName} ${student.lastName}`,
      studentNumber: student.studentNumber,
      feeStructureId: invoice.feeStructureId,
      feeStructureName: feeStructure.name,
      academicYearId: invoice.academicYearId,
      academicYearName: academicYear.name,
      termId: invoice.termId,
      termName: term?.name ?? null,
      totalAmount: invoice.totalAmount.toNumber(),
      paidAmount: invoice.paidAmount.toNumber(),
      status: invoice.status,
      dueDate: invoice.dueDate,
      issuedAt: invoice.issuedAt,
      createdAt: invoice.createdAt,
      updatedAt: invoice.updatedAt,
    };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ConflictError("An invoice already exists for this student and fee structure.");
    }
    throw error;
  }
}

export type InvoiceWithPayments = InvoiceRecord & {
  payments: PaymentRecord[];
};

export type PaymentRecord = {
  id: string;
  invoiceId: string;
  amount: number;
  method: string;
  reference: string | null;
  notes: string | null;
  paidAt: Date;
  recordedById: string | null;
  recordedByName: string | null;
  createdAt: Date;
};

export async function recordPayment(
  input: {
    schoolId: string;
    invoiceId: string;
    amount: number;
    method: "CASH" | "BANK_TRANSFER" | "MOBILE_MONEY" | "CARD" | "CHEQUE";
    reference?: string | null;
    notes?: string | null;
  },
  db: PrismaClient = prisma,
): Promise<PaymentRecord> {
  const invoice = await db.studentInvoice.findFirst({
    where: { id: input.invoiceId, schoolId: input.schoolId },
  });

  if (!invoice) throw new ValidationError("Invoice not found.");

  const remaining = invoice.totalAmount.toNumber() - invoice.paidAmount.toNumber();
  if (input.amount > remaining + 0.001) {
    throw new ValidationError(`Payment amount exceeds remaining balance of ${remaining.toFixed(2)}.`);
  }

  try {
    const payment = await db.$transaction(async (tx) => {
      const p = await tx.payment.create({
        data: {
          schoolId: input.schoolId,
          invoiceId: input.invoiceId,
          amount: new Prisma.Decimal(input.amount),
          method: input.method,
          reference: input.reference?.trim() || null,
          notes: input.notes?.trim() || null,
        },
        include: {
          recordedBy: { select: { firstName: true, lastName: true } },
        },
      });

      const newPaidAmount = invoice.paidAmount.toNumber() + input.amount;
      const newStatus =
        newPaidAmount >= invoice.totalAmount.toNumber() - 0.001 ? "PAID" : "PARTIAL";

      await tx.studentInvoice.update({
        where: { id: input.invoiceId },
        data: {
          paidAmount: new Prisma.Decimal(newPaidAmount),
          status: newStatus,
        },
      });

      return p;
    });

    return {
      id: payment.id,
      invoiceId: payment.invoiceId,
      amount: payment.amount.toNumber(),
      method: payment.method,
      reference: payment.reference,
      notes: payment.notes,
      paidAt: payment.paidAt,
      recordedById: payment.recordedById,
      recordedByName: payment.recordedBy
        ? `${payment.recordedBy.firstName} ${payment.recordedBy.lastName}`
        : null,
      createdAt: payment.createdAt,
    };
  } catch (error) {
    throw error;
  }
}

export async function getFeeStructures(
  schoolId: string,
  filters: { academicYearId?: string; gradeId?: string; isActive?: boolean } = {},
): Promise<FeeStructureRecord[]> {
  const structures = await prisma.feeStructure.findMany({
    where: {
      schoolId,
      ...(filters.academicYearId ? { academicYearId: filters.academicYearId } : {}),
      ...(filters.gradeId ? { gradeId: filters.gradeId } : {}),
      ...(filters.isActive !== undefined ? { isActive: filters.isActive } : {}),
    },
    include: {
      grade: { select: { code: true } },
      academicYear: { select: { name: true } },
      term: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return structures.map((fs) => ({
    id: fs.id,
    schoolId: fs.schoolId,
    name: fs.name,
    description: fs.description,
    amount: fs.amount.toNumber(),
    gradeId: fs.gradeId,
    gradeCode: fs.grade?.code ?? null,
    academicYearId: fs.academicYearId,
    academicYearName: fs.academicYear.name,
    termId: fs.termId,
    termName: fs.term?.name ?? null,
    isRecurring: fs.isRecurring,
    isActive: fs.isActive,
    createdAt: fs.createdAt,
    updatedAt: fs.updatedAt,
  }));
}

export async function getInvoices(
  schoolId: string,
  filters: {
    studentId?: string;
    academicYearId?: string;
    termId?: string;
    status?: string;
  } = {},
): Promise<InvoiceRecord[]> {
  const invoices = await prisma.studentInvoice.findMany({
    where: {
      schoolId,
      ...(filters.studentId ? { studentId: filters.studentId } : {}),
      ...(filters.academicYearId ? { academicYearId: filters.academicYearId } : {}),
      ...(filters.termId ? { termId: filters.termId } : {}),
      ...(filters.status ? { status: filters.status as "DRAFT" | "ISSUED" | "PAID" | "PARTIAL" | "OVERDUE" | "CANCELLED" } : {}),
    },
    include: {
      student: { select: { firstName: true, lastName: true, studentNumber: true } },
      feeStructure: { select: { name: true } },
      academicYear: { select: { name: true } },
      term: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return invoices.map((inv) => ({
    id: inv.id,
    schoolId: inv.schoolId,
    studentId: inv.studentId,
    studentName: `${inv.student.firstName} ${inv.student.lastName}`,
    studentNumber: inv.student.studentNumber,
    feeStructureId: inv.feeStructureId,
    feeStructureName: inv.feeStructure.name,
    academicYearId: inv.academicYearId,
    academicYearName: inv.academicYear.name,
    termId: inv.termId,
    termName: inv.term?.name ?? null,
    totalAmount: inv.totalAmount.toNumber(),
    paidAmount: inv.paidAmount.toNumber(),
    status: inv.status,
    dueDate: inv.dueDate,
    issuedAt: inv.issuedAt,
    createdAt: inv.createdAt,
    updatedAt: inv.updatedAt,
  }));
}

export async function getInvoiceById(schoolId: string, id: string) {
  return prisma.studentInvoice.findFirst({
    where: { id, schoolId },
    include: {
      student: { select: { firstName: true, lastName: true, studentNumber: true } },
      feeStructure: { select: { name: true } },
      academicYear: { select: { name: true } },
      term: { select: { name: true } },
      payments: {
        include: { recordedBy: { select: { firstName: true, lastName: true } } },
        orderBy: { paidAt: "desc" },
      },
    },
  });
}

export async function getPaymentsForInvoice(schoolId: string, invoiceId: string): Promise<PaymentRecord[]> {
  const payments = await prisma.payment.findMany({
    where: { invoiceId, schoolId },
    include: { recordedBy: { select: { firstName: true, lastName: true } } },
    orderBy: { paidAt: "desc" },
  });

  return payments.map((p) => ({
    id: p.id,
    invoiceId: p.invoiceId,
    amount: p.amount.toNumber(),
    method: p.method,
    reference: p.reference,
    notes: p.notes,
    paidAt: p.paidAt,
    recordedById: p.recordedById,
    recordedByName: p.recordedBy
      ? `${p.recordedBy.firstName} ${p.recordedBy.lastName}`
      : null,
    createdAt: p.createdAt,
  }));
}

export async function issueInvoice(id: string, schoolId: string, db: PrismaClient = prisma) {
  const invoice = await db.studentInvoice.findFirst({ where: { id, schoolId } });
  if (!invoice) throw new ValidationError("Invoice not found.");
  if (invoice.status !== "DRAFT") throw new ValidationError("Only draft invoices can be issued.");

  const updated = await db.studentInvoice.update({
    where: { id },
    data: {
      status: "ISSUED",
      issuedAt: new Date(),
    },
  });

  return updated;
}

export async function cancelInvoice(id: string, schoolId: string, db: PrismaClient = prisma) {
  const invoice = await db.studentInvoice.findFirst({ where: { id, schoolId } });
  if (!invoice) throw new ValidationError("Invoice not found.");
  if (invoice.paidAmount.toNumber() > 0) throw new ValidationError("Cannot cancel an invoice with payments.");

  const updated = await db.studentInvoice.update({
    where: { id },
    data: { status: "CANCELLED" },
  });

  return updated;
}

export async function deleteFeeStructure(id: string, schoolId: string, db: PrismaClient = prisma) {
  const existing = await db.feeStructure.findFirst({ where: { id, schoolId } });
  if (!existing) throw new ValidationError("Fee structure not found.");

  await db.feeStructure.delete({ where: { id } });
  return { id };
}

export async function deleteInvoice(id: string, schoolId: string, db: PrismaClient = prisma) {
  const existing = await db.studentInvoice.findFirst({ where: { id, schoolId } });
  if (!existing) throw new ValidationError("Invoice not found.");
  if (existing.paidAmount.toNumber() > 0) throw new ValidationError("Cannot delete an invoice with payments.");

  await db.studentInvoice.delete({ where: { id } });
  return { id };
}
