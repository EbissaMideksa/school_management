import { NextResponse, type NextRequest } from "next/server";
import { authenticate } from "@/lib/auth/service";
import { loginSchema } from "@/lib/validation";
import { SESSION_COOKIE, sessionCookieOptions, signSessionToken } from "@/lib/auth/jwt";
import { logAudit } from "@/lib/audit";
import type { SessionUser } from "@/lib/auth/session";
import {
  resetRateLimit,
  isRateLimited,
  registerFailedAttempt,
  retryAfterSeconds,
} from "@/lib/auth/rate-limit";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function clientIp(request: NextRequest): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}

function publicUser(user: SessionUser) {
  return {
    id: user.id,
    schoolId: user.schoolId,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    name: user.name,
    phone: user.phone,
    status: user.status,
    roles: user.roles,
  };
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400, headers: NO_STORE });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid email or password." }, { status: 400, headers: NO_STORE });
  }

  const key = `${clientIp(request)}:${parsed.data.email}`;
  if (isRateLimited(key)) {
    return NextResponse.json(
      { error: "Too many failed attempts. Please try again later." },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(retryAfterSeconds(key)) } },
    );
  }

  const user = await authenticate(parsed.data.email, parsed.data.password);

  if (!user) {
    registerFailedAttempt(key);
    await logAudit({
      action: "auth.login.failed",
      entityType: "USER",
      metadata: { email: parsed.data.email },
      ipAddress: clientIp(request),
    });
    return NextResponse.json({ error: "Invalid email or password." }, { status: 401, headers: NO_STORE });
  }

  resetRateLimit(key);
  const token = await signSessionToken({ sub: user.id, schoolId: user.schoolId });

  await logAudit({
    schoolId: user.schoolId,
    userId: user.id,
    action: "auth.login.success",
    entityType: "USER",
    entityId: user.id,
    ipAddress: clientIp(request),
  });

  const response = NextResponse.json({ user: publicUser(user) });
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions);
  response.headers.set("Cache-Control", "no-store");
  return response;
}