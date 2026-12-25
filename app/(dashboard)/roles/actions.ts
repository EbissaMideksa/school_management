"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/session";
import { logAudit } from "@/lib/audit";
import { createRole, updateRolePermissions, deleteRole } from "@/lib/services/roles";
import { ConflictError, ValidationError } from "@/lib/services/errors";
import { failure, success, type ActionState } from "@/lib/form-state";

export async function createRoleAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission("roles.manage");

  const code = String(formData.get("code") ?? "");
  const name = String(formData.get("name") ?? "");
  const description = String(formData.get("description") ?? "");
  const permissionCodes = formData.getAll("permissions").map(String);

  if (!code.trim() || !name.trim()) {
    return failure("Role code and name are required.");
  }

  try {
    const role = await createRole({
      schoolId: session.user.schoolId,
      code,
      name,
      description: description || null,
      permissionCodes,
    });

    await logAudit({
      schoolId: session.user.schoolId,
      userId: session.user.id,
      action: "roles.create",
      entityType: "Role",
      entityId: role.id,
      metadata: { code: role.code, name: role.name, permissions: role.permissions },
    });

    revalidatePath("/roles");
    return success(`Role "${role.name}" created.`);
  } catch (error) {
    if (error instanceof ValidationError || error instanceof ConflictError) {
      return failure(error.message);
    }
    console.error("Failed to create role", error);
    return failure("Unable to create the role. Please try again.");
  }
}

export async function updateRolePermissionsAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission("roles.manage");

  const roleId = String(formData.get("roleId") ?? "");
  if (!roleId) return failure("Role ID is required.");

  const permissionCodes = formData.getAll("permissions").map(String);

  try {
    const role = await updateRolePermissions(roleId, session.user.schoolId, permissionCodes);

    await logAudit({
      schoolId: session.user.schoolId,
      userId: session.user.id,
      action: "roles.permissions.update",
      entityType: "Role",
      entityId: role.id,
      metadata: { code: role.code, permissions: role.permissions },
    });

    revalidatePath("/roles");
    return success(`Permissions updated for "${role.name}".`);
  } catch (error) {
    if (error instanceof ValidationError || error instanceof ConflictError) {
      return failure(error.message);
    }
    console.error("Failed to update role permissions", error);
    return failure("Unable to update permissions. Please try again.");
  }
}

export async function deleteRoleAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const session = await requirePermission("roles.manage");

  const roleId = String(formData.get("roleId") ?? "");
  if (!roleId) return failure("Role ID is required.");

  try {
    await deleteRole(roleId, session.user.schoolId);

    await logAudit({
      schoolId: session.user.schoolId,
      userId: session.user.id,
      action: "roles.delete",
      entityType: "Role",
      entityId: roleId,
    });

    revalidatePath("/roles");
    return success("Role deleted.");
  } catch (error) {
    if (error instanceof ValidationError) {
      return failure(error.message);
    }
    console.error("Failed to delete role", error);
    return failure("Unable to delete the role. Please try again.");
  }
}
