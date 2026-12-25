"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { SESSION_COOKIE } from "@/lib/auth/jwt";
import { logAudit } from "@/lib/audit";

export async function logoutAction(): Promise<void> {
  const session = await getSession();

  if (session) {
    await logAudit({
      schoolId: session.user.schoolId,
      userId: session.user.id,
      action: "auth.logout",
      entityType: "USER",
      entityId: session.user.id,
    });
  }

  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}