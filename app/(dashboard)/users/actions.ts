"use server";

import { Prisma } from "@prisma/client";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/session";
import { hashPassword } from "@/lib/auth/password";
import { logAudit } from "@/lib/audit";
import { createUserSchema, updateUserStatusSchema } from "@/lib/validation";
import type { UserActionState } from "@/app/(dashboard)/users/types";

function fieldErrors(error: z.ZodError) {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.map(String).join(".") || "form";
    if (!result[key]) result[key] = issue.message;
  }
  return result;
}

export async function createUserAction(
  _previous: UserActionState,
  formData: FormData,
): Promise<UserActionState> {
  const session = await requirePermission("users.create");

  const parsed = createUserSchema.safeParse({
    firstName: String(formData.get("firstName") ?? ""),
    lastName: String(formData.get("lastName") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    roleCodes: formData.getAll("roleCodes").map((value) => String(value)),
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: "Please correct the highlighted fields.",
      fieldErrors: fieldErrors(parsed.error),
    };
  }

  const roleCodes = Array.from(new Set(parsed.data.roleCodes));
  const roles = await prisma.role.findMany({
    where: { schoolId: session.user.schoolId, code: { in: roleCodes } },
    select: { id: true, code: true },
  });

  if (roles.length !== roleCodes.length) {
    return {
      ok: false,
      message: "One or more selected roles are invalid.",
      fieldErrors: { roleCodes: "Select valid roles for this school." },
    };
  }

  try {
    const user = await prisma.user.create({
      data: {
        schoolId: session.user.schoolId,
        firstName: parsed.data.firstName,
        lastName: parsed.data.lastName,
        email: parsed.data.email,
        phone: parsed.data.phone ? parsed.data.phone : null,
        passwordHash: await hashPassword(parsed.data.password),
        status: "ACTIVE",
        roles: { create: roles.map((role) => ({ roleId: role.id })) },
      },
      select: { id: true, email: true },
    });

    await logAudit({
      schoolId: session.user.schoolId,
      userId: session.user.id,
      action: "users.create",
      entityType: "User",
      entityId: user.id,
      metadata: { email: user.email, roles: roles.map((role) => role.code) },
    });

    revalidatePath("/users");
    return { ok: true, message: `User ${user.email} was created.` };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        ok: false,
        message: "A user with that email already exists.",
        fieldErrors: { email: "This email is already in use." },
      };
    }

    console.error("Failed to create user", error);
    return { ok: false, message: "Unable to create the user. Please try again." };
  }
}

export async function toggleUserStatusAction(formData: FormData): Promise<void> {
  const session = await requirePermission("users.update");

  const parsed = updateUserStatusSchema.safeParse({
    userId: formData.get("userId"),
    status: formData.get("status"),
  });

  if (!parsed.success) redirect("/users");

  const target = await prisma.user.findFirst({
    where: { id: parsed.data.userId, schoolId: session.user.schoolId },
  });

  if (!target || target.id === session.user.id) redirect("/users");

  await prisma.user.update({
    where: { id: target.id },
    data: { status: parsed.data.status },
  });

  await logAudit({
    schoolId: session.user.schoolId,
    userId: session.user.id,
    action: parsed.data.status === "ACTIVE" ? "users.activate" : "users.suspend",
    entityType: "User",
    entityId: target.id,
    metadata: { from: String(target.status), to: parsed.data.status },
  });

  revalidatePath("/users");
}