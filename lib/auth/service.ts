import { prisma } from "@/lib/prisma";
import { getDummyHash, verifyPassword } from "@/lib/auth/password";
import { toSessionUser, type SessionUser } from "@/lib/auth/session";

export type AuthenticatedUser = SessionUser;

export async function authenticate(
  email: string,
  password: string,
): Promise<AuthenticatedUser | null> {
  const normalizedEmail = email.trim().toLowerCase();

  const record = await prisma.user.findFirst({
    where: { email: normalizedEmail, deletedAt: null },
    include: {
      roles: {
        include: {
          role: {
            include: { permissions: { include: { permission: true } } },
          },
        },
      },
      permissions: { include: { permission: true } },
    },
  });

  const hash = record?.passwordHash ?? (await getDummyHash());
  const valid = await verifyPassword(password, hash);

  if (!record || !valid || record.status !== "ACTIVE") return null;

  await prisma.user.update({
    where: { id: record.id },
    data: { lastLoginAt: new Date() },
  });

  return toSessionUser(record);
}