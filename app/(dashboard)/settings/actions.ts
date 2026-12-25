"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/session";
import { logAudit } from "@/lib/audit";
import { schoolProfileSchema } from "@/lib/validation";

export async function updateSchoolProfileAction(formData: FormData): Promise<void> {
  const session = await requirePermission("settings.manage");

  const parsed = schoolProfileSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    code: String(formData.get("code") ?? ""),
    address: String(formData.get("address") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    email: String(formData.get("email") ?? ""),
    timezone: String(formData.get("timezone") ?? ""),
    currency: String(formData.get("currency") ?? ""),
  });

  if (!parsed.success) redirect("/settings?error=invalid");

  const school = await prisma.school.findUnique({
    where: { id: session.user.schoolId },
  });

  if (!school) redirect("/settings");

  const payload = {
    name: parsed.data.name,
    code: parsed.data.code,
    address: parsed.data.address?.trim() ? parsed.data.address.trim() : null,
    phone: parsed.data.phone?.trim() ? parsed.data.phone.trim() : null,
    email: parsed.data.email?.trim() ? parsed.data.email.trim() : null,
    timezone: parsed.data.timezone,
    currency: parsed.data.currency.toUpperCase(),
  };

  try {
    await prisma.school.update({
      where: { id: school.id },
      data: payload,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      redirect("/settings?error=code");
    }
    console.error("Failed to update school", error);
    redirect("/settings?error=failed");
  }

  await logAudit({
    schoolId: school.id,
    userId: session.user.id,
    action: "school.update",
    entityType: "School",
    entityId: school.id,
    metadata: {
      name: payload.name,
      code: payload.code,
      timezone: payload.timezone,
      currency: payload.currency,
    },
  });

  revalidatePath("/settings");
  revalidatePath("/dashboard");
  redirect("/settings?saved=1");
}