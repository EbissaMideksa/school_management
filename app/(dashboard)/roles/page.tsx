import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/session";
import { Badge } from "@/components/ui/badge";
import { RolesManager } from "@/components/roles/roles-manager";
import { getRoles } from "@/lib/services/roles";

export default async function RolesPage() {
  const session = await requirePermission("roles.view");
  const canManage = session.permissions.includes("roles.manage");

  const [roles, permissions] = await Promise.all([
    getRoles(session.user.schoolId),
    prisma.permission.findMany({ orderBy: [{ module: "asc" }, { code: "asc" }] }),
  ]);

  const permissionList = permissions.map((p) => ({
    code: p.code,
    module: p.module,
    description: p.description,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">Roles & Permissions</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage roles and their permission assignments.
          </p>
        </div>
        <Badge variant="brand">{roles.length} roles</Badge>
      </div>

      <RolesManager
        roles={roles.map((r) => ({
          id: r.id,
          code: r.code,
          name: r.name,
          description: r.description,
          schoolId: r.schoolId,
          permissions: r.permissions,
          userCount: r.userCount,
        }))}
        permissions={permissionList}
        canManage={canManage}
      />
    </div>
  );
}
