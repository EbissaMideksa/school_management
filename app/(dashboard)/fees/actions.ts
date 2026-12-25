"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/session";
import { logAudit } from "@/lib/audit";
import { feeStructureSchema, invoiceSchema, paymentSchema } from "@/lib/student-validation";
import {
  createFeeStructure,
  createInvoice,
  recordPayment,
  issueInvoice,
  cancelInvoice,
} from "@/lib/services/fees";
import { ConflictError, ValidationError } from "@/lib/services/errors";
import { failure, success, toActionState, type ActionState } from "@/lib/form-state";

function parseDate(value: string): Date | null {
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export async function createFeeStructureAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission("fees.manage");

  const parsed = feeStructureSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    description: String(formData.get("description") ?? ""),
    amount: String(formData.get("amount") ?? ""),
    gradeId: String(formData.get("gradeId") ?? ""),
    academicYearId: String(formData.get("academicYearId") ?? ""),
    termId: String(formData.get("termId") ?? ""),
    isRecurring: formData.get("isRecurring") === "on",
    isActive: formData.get("isActive") === "on",
  });

  if (!parsed.success) return toActionState(parsed.error);

  try {
    const result = await createFeeStructure({
      schoolId: session.user.schoolId,
      name: parsed.data.name,
      description: parsed.data.description || null,
      amount: parsed.data.amount,
      gradeId: parsed.data.gradeId || null,
      academicYearId: parsed.data.academicYearId,
      termId: parsed.data.termId || null,
      isRecurring: parsed.data.isRecurring,
      isActive: parsed.data.isActive,
    });

    await logAudit({
      schoolId: session.user.schoolId,
      userId: session.user.id,
      action: "fees.structure.create",
      entityType: "FeeStructure",
      entityId: result.id,
      metadata: { name: result.name, amount: result.amount },
    });

    revalidatePath("/fees");
    return success(`Fee structure "${result.name}" created.`);
  } catch (error) {
    if (error instanceof ValidationError || error instanceof ConflictError) {
      return failure(error.message);
    }
    console.error("Failed to create fee structure", error);
    return failure("Unable to create the fee structure. Please try again.");
  }
}

export async function createInvoiceAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission("fees.invoice");

  const parsed = invoiceSchema.safeParse({
    studentId: String(formData.get("studentId") ?? ""),
    feeStructureId: String(formData.get("feeStructureId") ?? ""),
    academicYearId: String(formData.get("academicYearId") ?? ""),
    termId: String(formData.get("termId") ?? ""),
    totalAmount: String(formData.get("totalAmount") ?? ""),
    dueDate: String(formData.get("dueDate") ?? ""),
  });

  if (!parsed.success) return toActionState(parsed.error);

  const dueDate = parsed.data.dueDate ? parseDate(parsed.data.dueDate) : null;

  try {
    const result = await createInvoice({
      schoolId: session.user.schoolId,
      studentId: parsed.data.studentId,
      feeStructureId: parsed.data.feeStructureId,
      academicYearId: parsed.data.academicYearId,
      termId: parsed.data.termId || null,
      totalAmount: parsed.data.totalAmount,
      dueDate,
    });

    await logAudit({
      schoolId: session.user.schoolId,
      userId: session.user.id,
      action: "fees.invoice.create",
      entityType: "StudentInvoice",
      entityId: result.id,
      metadata: { studentId: result.studentId, totalAmount: result.totalAmount },
    });

    revalidatePath("/fees");
    return success(`Invoice created for ${result.studentName}.`);
  } catch (error) {
    if (error instanceof ValidationError || error instanceof ConflictError) {
      return failure(error.message);
    }
    console.error("Failed to create invoice", error);
    return failure("Unable to create the invoice. Please try again.");
  }
}

export async function recordPaymentAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission("fees.payment");

  const parsed = paymentSchema.safeParse({
    invoiceId: String(formData.get("invoiceId") ?? ""),
    amount: String(formData.get("amount") ?? ""),
    method: String(formData.get("method") ?? ""),
    reference: String(formData.get("reference") ?? ""),
    notes: String(formData.get("notes") ?? ""),
  });

  if (!parsed.success) return toActionState(parsed.error);

  try {
    const result = await recordPayment({
      schoolId: session.user.schoolId,
      invoiceId: parsed.data.invoiceId,
      amount: parsed.data.amount,
      method: parsed.data.method,
      reference: parsed.data.reference || null,
      notes: parsed.data.notes || null,
    });

    await logAudit({
      schoolId: session.user.schoolId,
      userId: session.user.id,
      action: "fees.payment.record",
      entityType: "Payment",
      entityId: result.id,
      metadata: { invoiceId: parsed.data.invoiceId, amount: result.amount, method: result.method },
    });

    revalidatePath("/fees");
    return success(`Payment of ${result.amount} recorded.`);
  } catch (error) {
    if (error instanceof ValidationError || error instanceof ConflictError) {
      return failure(error.message);
    }
    console.error("Failed to record payment", error);
    return failure("Unable to record the payment. Please try again.");
  }
}

export async function issueInvoiceAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission("fees.invoice");

  const id = String(formData.get("id") ?? "");
  if (!id) return failure("Invoice ID is required.");

  try {
    await issueInvoice(id, session.user.schoolId);

    await logAudit({
      schoolId: session.user.schoolId,
      userId: session.user.id,
      action: "fees.invoice.issue",
      entityType: "StudentInvoice",
      entityId: id,
    });

    revalidatePath("/fees");
    return success("Invoice issued.");
  } catch (error) {
    if (error instanceof ValidationError) {
      return failure(error.message);
    }
    console.error("Failed to issue invoice", error);
    return failure("Unable to issue the invoice. Please try again.");
  }
}

export async function cancelInvoiceAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission("fees.invoice");

  const id = String(formData.get("id") ?? "");
  if (!id) return failure("Invoice ID is required.");

  try {
    await cancelInvoice(id, session.user.schoolId);

    await logAudit({
      schoolId: session.user.schoolId,
      userId: session.user.id,
      action: "fees.invoice.cancel",
      entityType: "StudentInvoice",
      entityId: id,
    });

    revalidatePath("/fees");
    return success("Invoice cancelled.");
  } catch (error) {
    if (error instanceof ValidationError) {
      return failure(error.message);
    }
    console.error("Failed to cancel invoice", error);
    return failure("Unable to cancel the invoice. Please try again.");
  }
}
