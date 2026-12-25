import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { seedDatabase } from "@/prisma/seed";
import { authenticate } from "@/lib/auth/service";
import { POST as loginRoute } from "@/app/api/auth/login/route";
import { SESSION_COOKIE } from "@/lib/auth/jwt";
import { clearRateLimits } from "@/lib/auth/rate-limit";
import { hashPassword } from "@/lib/auth/password";

function loginRequest(email: string, password: string): NextRequest {
  return new NextRequest("http://localhost/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
}

beforeAll(async () => {
  await seedDatabase(prisma);
});

beforeEach(() => {
  clearRateLimits();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("authentication", () => {
  it("seeds an idempotent demo dataset", async () => {
    const first = await seedDatabase(prisma);
    const second = await seedDatabase(prisma);

    expect(first.school.code).toBe("SIS");
    expect(second.school.code).toBe("SIS");

    const admins = await prisma.user.count({
      where: { schoolId: first.school.id, email: "admin@school.test" },
    });
    expect(admins).toBe(1);
  });

  it("authenticates a seeded user with role-based permissions", async () => {
    const user = await authenticate("ADMIN@SCHOOL.TEST", "Password123!");

    expect(user).not.toBeNull();
    expect(user?.email).toBe("admin@school.test");
    expect(user?.roles.map((role) => role.code)).toContain("school-admin");
    expect(user?.permissions).toContain("users.create");
    expect(user?.permissions).toContain("settings.manage");
  });

  it("rejects an incorrect password", async () => {
    await expect(
      authenticate("admin@school.test", "WrongPassword123!"),
    ).resolves.toBeNull();
  });

  it("does not authenticate inactive users", async () => {
    const school = await prisma.school.findFirstOrThrow();
    const role = await prisma.role.findFirstOrThrow({
      where: { schoolId: school.id, code: "teacher" },
    });

    const user = await prisma.user.create({
      data: {
        schoolId: school.id,
        email: "inactive@test.local",
        passwordHash: await hashPassword("Password123!"),
        firstName: "Inactive",
        lastName: "User",
        status: "INACTIVE",
        roles: { create: [{ roleId: role.id }] },
      },
    });

    await expect(authenticate("inactive@test.local", "Password123!")).resolves.toBeNull();

    await prisma.user.delete({ where: { id: user.id } });
  });

  it("resolves custom role grants and revocations", async () => {
    const school = await prisma.school.findFirstOrThrow();
    const role = await prisma.role.create({
      data: {
        schoolId: school.id,
        code: "test-permissions",
        name: "Test Permissions",
        permissions: {
          create: [
            { permission: { connect: { code: "dashboard.view" } } },
            { permission: { connect: { code: "users.view" } } },
          ],
        },
      },
    });

    const user = await prisma.user.create({
      data: {
        schoolId: school.id,
        email: "permissions@test.local",
        passwordHash: await hashPassword("Password123!"),
        firstName: "Permission",
        lastName: "Tester",
        roles: { create: [{ roleId: role.id }] },
        permissions: {
          create: [
            { permission: { connect: { code: "users.create" } } },
            { permission: { connect: { code: "dashboard.view" } }, effect: "REVOKE" },
          ],
        },
      },
    });

    const authenticated = await authenticate("permissions@test.local", "Password123!");

    expect(authenticated?.permissions).toContain("users.view");
    expect(authenticated?.permissions).toContain("users.create");
    expect(authenticated?.permissions).not.toContain("dashboard.view");

    await prisma.user.delete({ where: { id: user.id } });
    await prisma.role.delete({ where: { id: role.id } });
  });

  it("logs successful sign-ins and issues a session cookie", async () => {
    const response = await loginRoute(
      loginRequest("admin@school.test", "Password123!"),
    );

    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(payload.user.email).toBe("admin@school.test");
    expect(payload.user.roles.map((role: { code: string }) => role.code)).toContain(
      "school-admin",
    );

    const token = response.cookies.get(SESSION_COOKIE)?.value;
    expect(token).toBeTruthy();

    const audit = await prisma.auditLog.findFirst({
      where: { action: "auth.login.success", userId: payload.user.id },
      orderBy: { createdAt: "desc" },
    });
    expect(audit).not.toBeNull();
    expect(audit?.metadata).toBeNull();
  });

  it("rejects invalid credentials and logs the failure", async () => {
    const response = await loginRoute(
      loginRequest("admin@school.test", "WrongPassword123!"),
    );

    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body.error).toBe("Invalid email or password.");

    const audit = await prisma.auditLog.findFirst({
      where: { action: "auth.login.failed" },
      orderBy: { createdAt: "desc" },
    });
    expect(audit).not.toBeNull();
  });

  it("rate-limits repeated failed sign-ins", async () => {
    const email = "blocked@school.test";

    for (let index = 0; index < 5; index += 1) {
      const response = await loginRoute(loginRequest(email, "WrongPassword123!"));
      expect(response.status).toBe(401);
    }

    const blocked = await loginRoute(loginRequest(email, "Password123!"));
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
  });
});