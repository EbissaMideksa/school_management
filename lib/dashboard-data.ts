import { prisma } from "@/lib/prisma";
import type { Session } from "@/lib/auth/session";
import { formatDateTime, relativeTime } from "@/lib/utils";

export type DashboardRole = {
  code: string;
  name: string;
  count: number;
  percent: number;
};

export type DashboardActivity = {
  id: string;
  action: string;
  entityType: string;
  description: string;
  user: string;
  time: string;
  relative: string;
};

export async function getDashboardOverview(session: Session) {
  const schoolId = session.user.schoolId;
  const since24Hours = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [school, activeUsers, accounts, roleCount, permissionCount, audit24h, settings, recentAudit, activeUserRecords, activeStudents, teachers, activeEnrollments] =
    await Promise.all([
      prisma.school.findUnique({ where: { id: schoolId } }),
      prisma.user.count({ where: { schoolId, deletedAt: null, status: "ACTIVE" } }),
      prisma.user.count({ where: { schoolId, deletedAt: null } }),
      prisma.role.count({ where: { schoolId } }),
      prisma.permission.count(),
      prisma.auditLog.count({ where: { schoolId, createdAt: { gte: since24Hours } } }),
      prisma.systemSetting.count(),
      prisma.auditLog.findMany({
        where: { schoolId },
        include: { user: { select: { firstName: true, lastName: true, email: true } } },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
      prisma.user.findMany({
        where: { schoolId, deletedAt: null, status: "ACTIVE" },
        include: { roles: { include: { role: true } } },
      }),
      prisma.student.count({ where: { schoolId, deletedAt: null, status: "ACTIVE" } }),
      prisma.teacher.count({ where: { schoolId, status: "ACTIVE" } }),
      prisma.enrollment.count({ where: { student: { schoolId }, status: "ACTIVE" } }),
    ]);

  const roleCounts = new Map<string, number>();
  let unassigned = 0;
  for (const user of activeUserRecords) {
    if (user.roles.length === 0) unassigned += 1;
    for (const entry of user.roles) {
      roleCounts.set(entry.role.code, (roleCounts.get(entry.role.code) ?? 0) + 1);
    }
  }

  const roles = await prisma.role.findMany({ where: { schoolId }, orderBy: { name: "asc" } });
  const roleRows: DashboardRole[] = roles
    .map((role) => ({ code: role.code, name: role.name, count: roleCounts.get(role.code) ?? 0, percent: 0 }))
    .filter((role) => role.count > 0);
  if (unassigned > 0) roleRows.push({ code: "unassigned", name: "Unassigned", count: unassigned, percent: 0 });

  const maxRoleCount = Math.max(1, ...roleRows.map((role) => role.count));
  for (const role of roleRows) role.percent = Math.round((role.count / maxRoleCount) * 100);

  const maintenanceSetting = await prisma.systemSetting.findUnique({
    where: { key: "maintenance_mode" },
  });
  const maintenanceMode = maintenanceSetting?.value === true;

  const activities: DashboardActivity[] = recentAudit.map((entry) => ({
    id: entry.id,
    action: entry.action,
    entityType: entry.entityType,
    description: `${entry.entityType}${entry.entityId ? ` · ${entry.entityId.slice(0, 8)}` : ""}`,
    user: entry.user
      ? `${entry.user.firstName} ${entry.user.lastName}`.trim()
      : "System",
    time: formatDateTime(entry.createdAt),
    relative: relativeTime(entry.createdAt),
  }));

  return {
    school,
    stats: {
      activeUsers,
      accounts,
      roleCount,
      permissionCount,
      audit24h,
      settings,
      activeStudents,
      teachers,
      activeEnrollments,
    },
    roleRows,
    activities,
    maintenanceMode,
  };
}