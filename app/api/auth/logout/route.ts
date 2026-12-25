import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth/session";
import { SESSION_COOKIE } from "@/lib/auth/jwt";
import { logAudit } from "@/lib/audit";

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (session) {
    await logAudit({
      schoolId: session.user.schoolId,
      userId: session.user.id,
      action: "auth.logout",
      entityType: "USER",
      entityId: session.user.id,
      ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    });
  }

  const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  response.cookies.delete(SESSION_COOKIE);
  return response;
}