export type PermissionDefinition = {
  code: string;
  module: string;
  description: string;
};

export const PERMISSIONS = [
  { code: "dashboard.view", module: "Dashboard", description: "View the school dashboard" },
  { code: "users.view", module: "Users", description: "View users and their roles" },
  { code: "users.create", module: "Users", description: "Create users" },
  { code: "users.update", module: "Users", description: "Update users and status" },
  { code: "users.delete", module: "Users", description: "Delete users" },
  { code: "users.activate", module: "Users", description: "Activate or suspend users" },
  { code: "roles.view", module: "Roles", description: "View roles and permissions" },
  { code: "roles.manage", module: "Roles", description: "Manage roles and permission assignments" },
  { code: "settings.view", module: "Settings", description: "View school and system settings" },
  { code: "settings.manage", module: "Settings", description: "Update school and system settings" },
  { code: "audit.view", module: "Audit", description: "View audit logs" },
  { code: "students.view", module: "Students", description: "View students and academic records" },
  { code: "students.create", module: "Students", description: "Register students" },
  { code: "students.update", module: "Students", description: "Update student records" },
  { code: "students.delete", module: "Students", description: "Delete students" },
  { code: "teachers.view", module: "Teachers", description: "View teachers and assignments" },
  { code: "teachers.create", module: "Teachers", description: "Create teachers" },
  { code: "teachers.update", module: "Teachers", description: "Update teachers and assignments" },
  { code: "classes.view", module: "Classes", description: "View academic structure" },
  { code: "classes.manage", module: "Classes", description: "Manage academic structure and enrollments" },
  { code: "assessments.view", module: "Assessments", description: "View student assessment records" },
  { code: "assessments.create", module: "Assessments", description: "Record student assessment scores" },
  { code: "assessments.update", module: "Assessments", description: "Update student assessment scores" },
  { code: "assessments.delete", module: "Assessments", description: "Delete student assessment records" },
  { code: "attendance.view", module: "Attendance", description: "View attendance records" },
  { code: "attendance.create", module: "Attendance", description: "Record student attendance" },
  { code: "attendance.update", module: "Attendance", description: "Update attendance records" },
  { code: "attendance.delete", module: "Attendance", description: "Delete attendance records" },
  { code: "fees.view", module: "Fees", description: "View fee structures and invoices" },
  { code: "fees.manage", module: "Fees", description: "Manage fee structures" },
  { code: "fees.invoice", module: "Fees", description: "Generate student invoices" },
  { code: "fees.payment", module: "Fees", description: "Record payments" },
  { code: "reports.view", module: "Reports", description: "View reports and analytics" },
] as const satisfies readonly PermissionDefinition[];

export const PERMISSION_CODES: readonly string[] = PERMISSIONS.map((permission) => permission.code);

export const PERMISSION_MODULES = Array.from(new Set(PERMISSIONS.map((permission) => permission.module)));

export function isValidPermission(code: string): boolean {
  return PERMISSION_CODES.includes(code);
}

export function resolvePermissionCodes(
  granted: string[],
  overrides: Array<{ code: string; effect: string }>,
): string[] {
  const grantedSet = new Set(granted.filter(isValidPermission));
  for (const override of overrides) {
    if (!isValidPermission(override.code)) continue;
    if (override.effect === "GRANT") grantedSet.add(override.code);
    else grantedSet.delete(override.code);
  }
  return Array.from(grantedSet).sort();
}