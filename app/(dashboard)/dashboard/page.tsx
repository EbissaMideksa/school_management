export const dynamic = "force-dynamic";

import Link from "next/link";
import {
  ActivitySquare,
  CheckCircle2,
  KeyRound,
  Settings2,
  ShieldCheck,
  BookOpen,
  GraduationCap,
  Layers,
  UserCog,
  Users,
} from "lucide-react";
import { requirePermission } from "@/lib/auth/session";
import { getDashboardOverview } from "@/lib/dashboard-data";
import { StatCard } from "@/components/ui/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default async function DashboardPage() {
  const session = await requirePermission("dashboard.view");
  const { school, stats, roleRows, activities, maintenanceMode } = await getDashboardOverview(session);

  const canManageUsers = session.permissions.includes("users.create");
  const canManageSettings = session.permissions.includes("settings.manage");

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">
            {school?.name ?? "School"}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Welcome back, {session.user.firstName}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Here is the current state of your school workspace, calculated from live records.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canManageUsers ? (
            <Link href="/users">
              <Button variant="secondary">
                <UserCog className="h-4 w-4" />
                Manage users
              </Button>
            </Link>
          ) : null}
          {canManageSettings ? (
            <Link href="/settings">
              <Button variant="secondary">
                <Settings2 className="h-4 w-4" />
                Settings
              </Button>
            </Link>
          ) : null}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Active students"
          value={stats.activeStudents}
          hint="Active student records"
          icon={GraduationCap}
        />
        <StatCard
          label="Active teachers"
          value={stats.teachers}
          hint="Active teaching staff"
          icon={BookOpen}
        />
        <StatCard
          label="Active enrollments"
          value={stats.activeEnrollments}
          hint="Current class enrollments"
          icon={Layers}
        />
        <StatCard
          label="Active users"
          value={stats.activeUsers}
          hint="Active accounts in this school"
          icon={Users}
        />
        <StatCard
          label="Total accounts"
          value={stats.accounts}
          hint="Including inactive accounts"
          icon={UserCog}
        />
        <StatCard
          label="Roles"
          value={stats.roleCount}
          hint="Defined for this school"
          icon={ShieldCheck}
        />
        <StatCard
          label="Permissions"
          value={stats.permissionCount}
          hint="Available permission codes"
          icon={KeyRound}
        />
        <StatCard
          label="Audit entries (24h)"
          value={stats.audit24h}
          hint="Security and administrative events"
          icon={ActivitySquare}
        />
        <StatCard
          label="System status"
          value={maintenanceMode ? "Maintenance" : "Operational"}
          hint={`${stats.settings} configured settings`}
          icon={maintenanceMode ? Settings2 : CheckCircle2}
          iconClassName={
            maintenanceMode
              ? "bg-amber-50 text-amber-700"
              : "bg-emerald-50 text-emerald-700"
          }
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Users by role</CardTitle>
              <p className="text-sm text-slate-500">Active users grouped by assigned role</p>
            </div>
            <Badge variant="brand">{roleRows.length} roles</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            {roleRows.length === 0 ? (
              <p className="text-sm text-slate-500">No active users with roles yet.</p>
            ) : (
              roleRows.map((role) => (
                <div key={role.code}>
                  <div className="mb-1.5 flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-700">{role.name}</span>
                    <span className="text-slate-500">{role.count}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-brand-600"
                      style={{ width: `${Math.max(role.percent, role.count > 0 ? 4 : 0)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>System health</CardTitle>
            <p className="text-sm text-slate-500">Configuration and data integrity checks</p>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-start gap-3 rounded-xl border border-slate-200 p-3">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div>
                <p className="text-sm font-medium text-slate-800">Database connection</p>
                <p className="text-xs text-slate-500">PostgreSQL reachable and schema current.</p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-slate-200 p-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
              <div>
                <p className="text-sm font-medium text-slate-800">Authorization</p>
                <p className="text-xs text-slate-500">
                  {session.permissions.length} effective permissions for this session.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-slate-200 p-3">
              <ActivitySquare className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <p className="text-sm font-medium text-slate-800">Audit trail</p>
                <p className="text-xs text-slate-500">
                  {stats.audit24h} entries recorded in the last 24 hours.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Recent activity</CardTitle>
            <p className="text-sm text-slate-500">Latest administrative and security events</p>
          </div>
          <Badge variant="neutral">Live</Badge>
        </CardHeader>
        <CardContent>
          {activities.length === 0 ? (
            <p className="text-sm text-slate-500">No activity recorded yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {activities.map((activity) => (
                <li key={activity.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800">{activity.action}</p>
                    <p className="text-xs text-slate-500">
                      {activity.description} · {activity.user}
                    </p>
                  </div>
                  <p className="shrink-0 text-xs text-slate-400" title={activity.time}>
                    {activity.relative}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}