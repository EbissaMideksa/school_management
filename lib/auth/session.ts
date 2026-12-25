import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { resolvePermissionCodes } from "@/lib/permissions";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/jwt";
import type { PermissionEffect, UserStatus } from "@prisma/client";

export type SessionRole = {
  id: string;
  code: string;
  name: string;
};

export type SessionUser = {
  id: string;
  schoolId: string;
  email: string;
  firstName: string;
  lastName: string;
  name: string;
  phone: string | null;
  status: UserStatus;
  roles: SessionRole[];
  permissions: string[];
};

export type Session = {
  user: SessionUser;
  permissions: string[];
};

type SessionSource = {
  id: string;
  schoolId: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  status: UserStatus;
  roles: Array<{
    role: {
      id: string;
      code: string;
      name: string;
      permissions: Array<{ permission: { code: string } }>;
    };
  }>;
  permissions: Array<{ permission: { code: string }; effect: PermissionEffect }>;
};

export function toSessionUser(source: SessionSource): SessionUser {
  const granted = source.roles.flatMap((entry) =>
    entry.role.permissions.map((permission) => permission.permission.code),
  );
  const overrides = source.permissions.map((entry) => ({
    code: entry.permission.code,
    effect: entry.effect,
  }));
  const permissions = resolvePermissionCodes(granted, overrides);

  return {
    id: source.id,
    schoolId: source.schoolId,
    email: source.email,
    firstName: source.firstName,
    lastName: source.lastName,
    name: `${source.firstName} ${source.lastName}`.trim(),
    phone: source.phone,
    status: source.status,
    roles: source.roles.map((entry) => ({
      id: entry.role.id,
      code: entry.role.code,
      name: entry.role.name,
    })),
    permissions,
  };
}

export async function getSession(): Promise<Session | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const claims = await verifySessionToken(token);
  if (!claims) return null;

  const record = await prisma.user.findFirst({
    where: {
      id: claims.sub,
      schoolId: claims.schoolId,
      deletedAt: null,
      status: "ACTIVE",
    },
    include: {
      roles: {
        include: {
          role: {
            include: {
              permissions: { include: { permission: true } },
            },
          },
        },
      },
      permissions: { include: { permission: true } },
    },
  });

  if (!record) return null;
  const session = toSessionUser(record);
  return { user: session, permissions: session.permissions };
}

export async function requireSession(): Promise<Session> {
  const session = await getSession();
  if (!session) return redirect("/login");
  return session;
}

export async function requirePermission(permission: string): Promise<Session> {
  const session = await requireSession();
  if (!session.permissions.includes(permission)) return redirect("/forbidden");
  return session;
}