"use client";

import { useActionState, useState } from "react";
import {
  createRoleAction,
  updateRolePermissionsAction,
  deleteRoleAction,
} from "@/app/(dashboard)/roles/actions";
import { type ActionState } from "@/lib/form-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

type Role = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  schoolId: string | null;
  permissions: string[];
  userCount: number;
};

type Permission = {
  code: string;
  module: string;
  description: string | null;
};

const initialState: ActionState = { ok: false, message: "" };

export function RolesManager({
  roles: initialRoles,
  permissions,
  canManage,
}: {
  roles: Role[];
  permissions: Permission[];
  canManage: boolean;
}) {
  const [roles] = useState(initialRoles);
  const [rolePerms, setRolePerms] = useState<Map<string, Set<string>>>(
    new Map(roles.map((r) => [r.id, new Set(r.permissions)])),
  );
  const [expandedModules, setExpandedModules] = useState<Set<string>>(new Set());
  const [deletedRoleId, setDeletedRoleId] = useState<string | null>(null);
  const [createState, createAction, createPending] = useActionState(createRoleAction, initialState);
  const [updateState] = useActionState(updateRolePermissionsAction, initialState);
  const [deleteState] = useActionState(deleteRoleAction, initialState);

  const [saving, setSaving] = useState(false);

  const modules = Array.from(new Set(permissions.map((p) => p.module)));

  const toggleModule = (mod: string) => {
    setExpandedModules((prev) => {
      const next = new Set(prev);
      if (next.has(mod)) next.delete(mod);
      else next.add(mod);
      return next;
    });
  };

  const isSystemRole = (roleId: string) => roles.find((r) => r.id === roleId)?.schoolId === null;

  const togglePerm = (roleId: string, code: string) => {
    if (isSystemRole(roleId)) return;
    setRolePerms((prev) => {
      const next = new Map(prev);
      const perms = new Set(next.get(roleId));
      if (perms.has(code)) perms.delete(code);
      else perms.add(code);
      next.set(roleId, perms);
      return next;
    });
  };

  const saveChanges = async () => {
    setSaving(true);
    const promises: Promise<ActionState>[] = [];
    for (const [roleId, perms] of rolePerms.entries()) {
      if (isSystemRole(roleId)) continue;
      const formData = new FormData();
      formData.append("roleId", roleId);
      for (const code of perms) formData.append("permissions", code);
      promises.push(updateRolePermissionsAction(initialState, formData));
    }
    await Promise.all(promises);
    setRolePerms(new Map(roles.map((r) => [r.id, new Set(r.permissions)])));
    setSaving(false);
  };

  const handleDelete = async (roleId: string) => {
    if (isSystemRole(roleId)) return;
    setDeletedRoleId(roleId);
    const formData = new FormData();
    formData.append("roleId", roleId);
    await deleteRoleAction(initialState, formData);
    setDeletedRoleId(null);
  };

  return (
    <div className="space-y-6">
      {createState.message ? (
        <p className={`rounded-xl px-3 py-2 text-sm ${createState.ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
          {createState.message}
        </p>
      ) : null}
      {updateState.message ? (
        <p className={`rounded-xl px-3 py-2 text-sm ${updateState.ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
          {updateState.message}
        </p>
      ) : null}
      {deleteState.message ? (
        <p className={`rounded-xl px-3 py-2 text-sm ${deleteState.ok ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
          {deleteState.message}
        </p>
      ) : null}

      <div className="space-y-6">
        {canManage ? (
          <Card>
            <CardHeader>
              <CardTitle>Create role</CardTitle>
              <p className="text-sm text-slate-500">Define a new role and assign permissions.</p>
            </CardHeader>
            <CardContent>
              <form action={createAction} className="space-y-4">
                <input name="code" required placeholder="Role code, e.g. librarian" className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm" />
                <input name="name" required placeholder="Role name, e.g. Librarian" className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm" />
                <textarea name="description" placeholder="Description (optional)" className="min-h-16 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                <div className="space-y-2">
                  {modules.map((mod) => {
                    const perms = permissions.filter((p) => p.module === mod);
                    const isExpanded = expandedModules.has(mod);
                    return (
                      <div key={mod} className="border border-slate-200 rounded-lg">
                        <button
                          type="button"
                          onClick={() => toggleModule(mod)}
                          className="w-full flex items-center justify-between px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 rounded-lg"
                        >
                          <span>{mod}</span>
                          <span className="text-xs text-slate-400">
                            {perms.length} permissions {isExpanded ? "▲" : "▼"}
                          </span>
                        </button>
                        {isExpanded ? (
                          <div className="px-3 pb-3 space-y-1">
                            {perms.map((p) => (
                              <label key={p.code} className="flex items-center gap-2 text-sm text-slate-700">
                                <input
                                  type="checkbox"
                                  name="permissions"
                                  value={p.code}
                                  className="h-4 w-4 rounded border-slate-300 text-brand-600"
                                />
                                <span>{p.code.split(".").pop()}</span>
                              </label>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
                <Button type="submit" disabled={createPending} className="w-full">
                  {createPending ? "Creating..." : "Create role"}
                </Button>
              </form>
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle>Role × Permission Matrix</CardTitle>
            <p className="text-sm text-slate-500">
              Tick or untick to grant or revoke permissions for each role. System roles are read-only.
            </p>
          </CardHeader>
          <CardContent>
            {canManage ? (
              <div className="space-y-4">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm min-w-[720px]">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-400">
                        <th className="pb-3 pr-4 font-medium">Permission</th>
                        {roles.map((role) => (
                          <th key={role.id} className="pb-3 pr-4 font-medium text-center">
                            <div className="flex flex-col items-center gap-1">
                              <p className="text-sm font-medium text-slate-900">{role.name}</p>
                              <p className="text-xs text-slate-500">{role.code}</p>
                              {role.schoolId === null ? (
                                <Badge variant="neutral" className="text-[10px]">System</Badge>
                              ) : null}
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {modules.map((mod) => {
                        const perms = permissions.filter((p) => p.module === mod);
                        const isExpanded = expandedModules.has(mod);
                        return (
                          <>
                            <tr key={`module-${mod}`}>
                              <td colSpan={roles.length + 1} className="bg-slate-50">
                                <button
                                  type="button"
                                  onClick={() => toggleModule(mod)}
                                  className="w-full flex items-center justify-between px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 rounded"
                                >
                                  <span>{mod}</span>
                                  <span className="text-xs text-slate-400">
                                    {perms.length} permissions {isExpanded ? "▲" : "▼"}
                                  </span>
                                </button>
                              </td>
                            </tr>
                            {isExpanded &&
                              perms.map((p) => (
                                <tr key={p.code}>
                                  <td className="py-3 pr-4 font-medium text-slate-900">
                                    {p.code.split(".").pop()}
                                  </td>
                                  {roles.map((role) => {
                                    const permsSet = rolePerms.get(role.id);
                                    const has = permsSet?.has(p.code) ?? false;
                                    return (
                                      <td
                                        key={role.id}
                                        className="py-3 pr-4 text-center"
                                      >
                                        <input
                                          type="checkbox"
                                          checked={has}
                                          onChange={() => togglePerm(role.id, p.code)}
                                          disabled={isSystemRole(role.id)}
                                          className="h-4 w-4 rounded border-slate-300 text-brand-600"
                                        />
                                      </td>
                                    );
                                  })}
                                </tr>
                              ))}
                          </>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <Button type="button" onClick={saveChanges} disabled={saving} className="w-full">
                  {saving ? "Saving changes..." : "Save permission changes"}
                </Button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm min-w-[720px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-400">
                      <th className="pb-3 pr-4 font-medium">Permission</th>
                      {roles.map((role) => (
                        <th key={role.id} className="pb-3 pr-4 font-medium text-center">
                          <div className="flex flex-col items-center gap-1">
                            <p className="text-sm font-medium text-slate-900">{role.name}</p>
                            <p className="text-xs text-slate-500">{role.code}</p>
                            {role.schoolId === null ? (
                              <Badge variant="neutral" className="text-[10px]">System</Badge>
                            ) : null}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {modules.map((mod) => {
                      const perms = permissions.filter((p) => p.module === mod);
                      const isExpanded = expandedModules.has(mod);
                      return (
                        <>
                          <tr key={`module-${mod}`}>
                            <td colSpan={roles.length + 1} className="bg-slate-50">
                              <button
                                type="button"
                                onClick={() => toggleModule(mod)}
                                className="w-full flex items-center justify-between px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 rounded"
                              >
                                <span>{mod}</span>
                                <span className="text-xs text-slate-400">
                                  {perms.length} permissions {isExpanded ? "▲" : "▼"}
                                </span>
                              </button>
                            </td>
                          </tr>
                          {isExpanded &&
                            perms.map((p) => (
                              <tr key={p.code}>
                                <td className="py-3 pr-4 font-medium text-slate-900">
                                  {p.code.split(".").pop()}
                                </td>
                                {roles.map((role) => {
                                  const permsSet = rolePerms.get(role.id);
                                  const has = permsSet?.has(p.code) ?? false;
                                  return (
                                    <td key={role.id} className="py-3 pr-4 text-center">
                                      <span className="inline-flex items-center gap-1">
                                        {has ? (
                                          <Badge variant="neutral" className="text-[10px] px-2 py-1">
                                            ✓
                                          </Badge>
                                        ) : (
                                          <span className="text-[10px] text-slate-400">—</span>
                                        )}
                                      </span>
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                        </>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {canManage && roles.length > 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>Delete role</CardTitle>
            </CardHeader>
            <CardContent className="p-5">
              <p className="text-sm text-slate-500">
                Select a role to delete. Roles with assigned users or system roles cannot be deleted.
              </p>
              <div className="mt-4 space-y-2">
                {roles.map((role) => {
                  const hasUsers = role.userCount > 0;
                  const isSys = isSystemRole(role.id);
                  return (
                    <button
                      key={role.id}
                      type="button"
                      disabled={hasUsers || isSys || deletedRoleId === role.id}
                      onClick={() => handleDelete(role.id)}
                      className={`w-full text-left px-4 py-2 rounded-lg border transition-colors ${
                        deletedRoleId === role.id
                          ? "border-rose-500 bg-rose-50"
                          : hasUsers || isSys
                          ? "border-slate-200 text-slate-400 hover:bg-slate-50"
                          : "border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-rose-600"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span>
                          {role.name} <span className="text-xs text-slate-500">{role.code}</span>
                        </span>
                        {hasUsers ? (
                          <span className="text-xs text-slate-400">{role.userCount} users</span>
                        ) : isSys ? (
                          <span className="text-xs text-slate-400">System role</span>
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
