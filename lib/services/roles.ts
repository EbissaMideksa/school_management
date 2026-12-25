import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ConflictError, ValidationError } from "@/lib/services/errors";

export type RoleRecord = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  schoolId: string | null;
  permissions: string[];
  userCount: number;
};

export async function getRoles(schoolId: string): Promise<RoleRecord[]> {
  const roles = await prisma.role.findMany({
    where: { OR: [{ schoolId }, { schoolId: null }] },
    include: {
      permissions: { include: { permission: true } },
      _count: { select: { users: true } },
    },
    orderBy: { name: "asc" },
  });

  return roles.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    description: r.description,
    schoolId: r.schoolId,
    permissions: r.permissions.map((rp) => rp.permission.code),
    userCount: r._count.users,
  }));
}

export async function getRoleById(schoolId: string, id: string) {
  return prisma.role.findFirst({
    where: { id, OR: [{ schoolId }, { schoolId: null }] },
    include: {
      permissions: { include: { permission: true } },
      _count: { select: { users: true } },
    },
  });
}

export async function createRole(
  input: { schoolId: string; code: string; name: string; description?: string | null; permissionCodes: string[] },
  db: PrismaClient = prisma,
): Promise<RoleRecord> {
  const existing = await db.role.findFirst({
    where: { schoolId: input.schoolId, code: input.code.trim() },
  });
  if (existing) throw new ConflictError("A role with that code already exists for this school.");

  const permissions = await db.permission.findMany({
    where: { code: { in: input.permissionCodes } },
  });

  const role = await db.role.create({
    data: {
      schoolId: input.schoolId,
      code: input.code.trim().toLowerCase().replace(/\s+/g, "-"),
      name: input.name.trim(),
      description: input.description?.trim() || null,
      permissions: {
        create: permissions.map((p) => ({ permissionId: p.id })),
      },
    },
    include: {
      permissions: { include: { permission: true } },
      _count: { select: { users: true } },
    },
  });

  return {
    id: role.id,
    code: role.code,
    name: role.name,
    description: role.description,
    schoolId: role.schoolId,
    permissions: role.permissions.map((rp) => rp.permission.code),
    userCount: role._count.users,
  };
}

export async function updateRolePermissions(
  id: string,
  schoolId: string,
  permissionCodes: string[],
  db: PrismaClient = prisma,
): Promise<RoleRecord> {
  const role = await db.role.findFirst({
    where: { id, OR: [{ schoolId }, { schoolId: null }] },
    include: { _count: { select: { users: true } } },
  });
  if (!role) throw new ValidationError("Role not found.");
  if (role.schoolId === null) throw new ValidationError("System roles cannot be modified.");

  const permissions = await db.permission.findMany({
    where: { code: { in: permissionCodes } },
  });

  await db.$transaction(async (tx) => {
    await tx.rolePermission.deleteMany({ where: { roleId: id } });
    if (permissions.length > 0) {
      await tx.rolePermission.createMany({
        data: permissions.map((p) => ({ roleId: id, permissionId: p.id })),
      });
    }
  });

  const updated = await db.role.findFirst({
    where: { id },
    include: {
      permissions: { include: { permission: true } },
      _count: { select: { users: true } },
    },
  });

  if (!updated) throw new ValidationError("Role not found after update.");

  return {
    id: updated.id,
    code: updated.code,
    name: updated.name,
    description: updated.description,
    schoolId: updated.schoolId,
    permissions: updated.permissions.map((rp) => rp.permission.code),
    userCount: updated._count.users,
  };
}

export async function deleteRole(id: string, schoolId: string, db: PrismaClient = prisma) {
  const role = await db.role.findFirst({
    where: { id, schoolId },
    include: { _count: { select: { users: true } } },
  });
  if (!role) throw new ValidationError("Role not found or cannot be deleted.");
  if (role._count.users > 0) throw new ValidationError("Cannot delete a role that has users assigned.");

  await db.rolePermission.deleteMany({ where: { roleId: id } });
  await db.role.delete({ where: { id } });
  return { id };
}
