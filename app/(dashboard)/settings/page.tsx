export const dynamic = "force-dynamic";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/auth/session";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { updateSchoolProfileAction } from "@/app/(dashboard)/settings/actions";
import { formatDateTime } from "@/lib/utils";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const session = await requirePermission("settings.view");
  const canManage = session.permissions.includes("settings.manage");
  const params = await searchParams;

  const [school, settings] = await Promise.all([
    prisma.school.findUnique({ where: { id: session.user.schoolId } }),
    prisma.systemSetting.findMany({ orderBy: { key: "asc" } }),
  ]);

  if (!school) return null;

  const feedback = params.saved
    ? params.saved === "1"
      ? { type: "success" as const, text: "School settings updated successfully." }
      : { type: "info" as const, text: "No changes were made." }
    : params.error
      ? {
          type: "error" as const,
          text:
            params.error === "code"
              ? "That school code is already in use."
              : params.error === "invalid"
                ? "Some settings are invalid. Please correct them."
                : "Unable to update settings. Please try again.",
        }
      : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">Settings</h1>
        <p className="mt-1 text-sm text-slate-500">
          Configure the school profile and review system settings.
        </p>
      </div>

      {feedback ? (
        <p
          role="status"
          className={`rounded-xl px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-800"
              : feedback.type === "error"
                ? "bg-rose-50 text-rose-800"
                : "bg-slate-100 text-slate-700"
          }`}
        >
          {feedback.text}
        </p>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>School profile</CardTitle>
            <p className="text-sm text-slate-500">
              These details identify the school across reports and communications.
            </p>
          </CardHeader>
          <CardContent>
            {canManage ? (
              <form action={updateSchoolProfileAction} className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="name" className="mb-1 block text-sm font-medium text-slate-700">
                    School name
                  </label>
                  <input
                    id="name"
                    name="name"
                    required
                    defaultValue={school.name}
                    className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                  />
                </div>
                <div>
                  <label htmlFor="code" className="mb-1 block text-sm font-medium text-slate-700">
                    School code
                  </label>
                  <input
                    id="code"
                    name="code"
                    required
                    maxLength={20}
                    defaultValue={school.code}
                    className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm uppercase outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="address" className="mb-1 block text-sm font-medium text-slate-700">
                    Address
                  </label>
                  <input
                    id="address"
                    name="address"
                    maxLength={500}
                    defaultValue={school.address ?? ""}
                    className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                  />
                </div>
                <div>
                  <label htmlFor="phone" className="mb-1 block text-sm font-medium text-slate-700">
                    Phone
                  </label>
                  <input
                    id="phone"
                    name="phone"
                    maxLength={40}
                    defaultValue={school.phone ?? ""}
                    className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                  />
                </div>
                <div>
                  <label htmlFor="email" className="mb-1 block text-sm font-medium text-slate-700">
                    Email
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    defaultValue={school.email ?? ""}
                    className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                  />
                </div>
                <div>
                  <label htmlFor="timezone" className="mb-1 block text-sm font-medium text-slate-700">
                    Timezone
                  </label>
                  <input
                    id="timezone"
                    name="timezone"
                    required
                    defaultValue={school.timezone}
                    className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                  />
                </div>
                <div>
                  <label htmlFor="currency" className="mb-1 block text-sm font-medium text-slate-700">
                    Currency
                  </label>
                  <input
                    id="currency"
                    name="currency"
                    required
                    maxLength={3}
                    defaultValue={school.currency}
                    className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm uppercase outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                  />
                </div>
                <div className="sm:col-span-2">
                  <Button type="submit">Save school profile</Button>
                </div>
              </form>
            ) : (
              <dl className="grid gap-4 sm:grid-cols-2">
                <ProfileField label="Name" value={school.name} />
                <ProfileField label="Code" value={school.code} />
                <ProfileField label="Address" value={school.address ?? "—"} />
                <ProfileField label="Phone" value={school.phone ?? "—"} />
                <ProfileField label="Email" value={school.email ?? "—"} />
                <ProfileField label="Timezone" value={school.timezone} />
                <ProfileField label="Currency" value={school.currency} />
              </dl>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>System settings</CardTitle>
            <p className="text-sm text-slate-500">Global configuration for this school.</p>
          </CardHeader>
          <CardContent className="space-y-3">
            {settings.map((setting) => (
              <div
                key={setting.id}
                className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 p-3"
              >
                <div className="min-w-0">
                  <p className="font-mono text-xs font-medium text-slate-800">{setting.key}</p>
                  <p className="mt-1 break-words text-xs text-slate-500">
                    {typeof setting.value === "string"
                      ? setting.value
                      : JSON.stringify(setting.value)}
                  </p>
                  {setting.description ? (
                    <p className="mt-1 text-xs text-slate-400">{setting.description}</p>
                  ) : null}
                </div>
                <Badge variant="neutral">{formatDateTime(setting.updatedAt)}</Badge>
              </div>
            ))}
            {settings.length === 0 ? (
              <p className="text-sm text-slate-500">No system settings configured.</p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Access</CardTitle>
          <p className="text-sm text-slate-500">Your current permissions</p>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {session.permissions.length === 0 ? (
              <Badge variant="warning">No permissions assigned</Badge>
            ) : (
              session.permissions.map((permission) => (
                <Badge key={permission} variant="brand">
                  {permission}
                </Badge>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function ProfileField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wider text-slate-400">{label}</dt>
      <dd className="mt-1 text-sm text-slate-800">{value}</dd>
    </div>
  );
}