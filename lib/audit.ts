import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

export type AuditMetadata = Prisma.InputJsonValue | null;

export type AuditInput = {
  schoolId?: string | null;
  userId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: AuditMetadata;
  ipAddress?: string | null;
};

export async function logAudit(
  input: AuditInput,
  options: { tx?: Prisma.TransactionClient } = {},
): Promise<void> {
  const db = options.tx ?? prisma;
  const data: Prisma.AuditLogUncheckedCreateInput = {
    schoolId: input.schoolId ?? null,
    userId: input.userId ?? null,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    ipAddress: input.ipAddress ?? null,
  };

  if (input.metadata !== null && input.metadata !== undefined) {
    data.metadata = input.metadata;
  }

  await db.auditLog.create({ data });
}