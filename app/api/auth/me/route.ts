import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }

  return NextResponse.json(
    {
      user: {
        id: session.user.id,
        schoolId: session.user.schoolId,
        email: session.user.email,
        name: session.user.name,
        roles: session.user.roles,
        permissions: session.permissions,
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}