export const dynamic = "force-dynamic";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/session";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CreateUserForm } from "@/components/users/create-user-form";
import { toggleUserStatusAction } from "@/app/(dashboard)/users/actions";
import { formatDateTime, initials } from "@/lib/utils";

const statusVariant = {
  ACTIVE: "success",
  INACTIVE: "warning",
  SUSPENDED: "danger",
} as const;

export default async function UsersPage() {
  const session = await requirePermission("users.view");
  const canCreate = session.permissions.includes("users.create");

  const [users, roles] = await Promise.all([
    prisma.user.findMany({
      where: { schoolId: session.user.schoolId, deletedAt: null },
      include: { roles: { include: { role: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.role.findMany({
      where: { schoolId: session.user.schoolId },
      select: { id: true, code: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">Users</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage accounts and role assignments for this school.
          </p>
        </div>
        <Badge variant="brand">{users.length} {users.length === 1 ? "account" : "accounts"}</Badge>
      </div>

      <div className="grid gap-6 xl:grid-cols-[360px_1fr]">
        {canCreate ? <CreateUserForm roles={roles} /> : null}

        <Card>
          <CardHeader>
            <CardTitle>Accounts</CardTitle>
            <p className="text-sm text-slate-500">
              Roles are checked server-side on every action.
            </p>
          </CardHeader>
          <CardContent>
            {users.length === 0 ? (
              <p className="text-sm text-slate-500">No users yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-400">
                      <th className="pb-3 pr-4 font-medium">User</th>
                      <th className="pb-3 pr-4 font-medium">Roles</th>
                      <th className="pb-3 pr-4 font-medium">Status</th>
                      <th className="pb-3 pr-4 font-medium">Last login</th>
                      <th className="pb-3 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((user) => (
                      <tr key={user.id}>
                        <td className="py-4 pr-4">
                          <div className="flex items-center gap-3">
                            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">
                              {initials(`${user.firstName} ${user.lastName}`)}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-medium text-slate-900">
                                {user.firstName} {user.lastName}
                              </p>
                              <p className="truncate text-xs text-slate-500">{user.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 pr-4">
                          <div className="flex flex-wrap gap-1">
                            {user.roles.map((entry) => (
                              <Badge key={entry.role.id} variant="neutral">
                                {entry.role.name}
                              </Badge>
                            ))}
                            {user.roles.length === 0 ? (
                              <Badge variant="warning">No role</Badge>
                            ) : null}
                          </div>
                        </td>
                        <td className="py-4 pr-4">
                          <Badge variant={statusVariant[user.status]}>{user.status}</Badge>
                        </td>
                        <td className="py-4 pr-4 text-slate-500">
                          {user.lastLoginAt ? formatDateTime(user.lastLoginAt) : "Never"}
                        </td>
                        <td className="py-4">
                          {user.id === session.user.id ? (
                            <span className="text-xs text-slate-400">Current user</span>
                          ) : (
                            <form action={toggleUserStatusAction}>
                              <input type="hidden" name="userId" value={user.id} />
                              <input
                                type="hidden"
                                name="status"
                                value={user.status === "ACTIVE" ? "INACTIVE" : "ACTIVE"}
                              />
                              <Button variant="ghost" size="sm" type="submit">
                                {user.status === "ACTIVE" ? "Suspend" : "Activate"}
                              </Button>
                            </form>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}