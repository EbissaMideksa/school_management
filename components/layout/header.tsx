"use client";

import { LogOut, Menu, ShieldCheck } from "lucide-react";
import { usePathname } from "next/navigation";
import { initials } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/app/(dashboard)/actions";
import type { SessionUser } from "@/lib/auth/session";

const TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/students": "Students",
  "/teachers": "Teachers",
  "/classes": "Classes",
  "/assessments": "Assessments",
  "/attendance": "Attendance",
  "/fees": "Fees",
  "/reports": "Reports",
  "/users": "Users",
  "/roles": "Roles",
  "/settings": "Settings",
};

export function Header({
  user,
  onMenuClick,
}: {
  user: SessionUser;
  onMenuClick: () => void;
}) {
  const pathname = usePathname();
  const title = TITLES[pathname.split("/")[1] ? `/${pathname.split("/")[1]}` : "/dashboard"] ?? "Dashboard";

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={onMenuClick}
        className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
        aria-label="Open navigation"
      >
        <Menu className="h-5 w-5" />
      </button>

      <div className="min-w-0 flex-1">
        <p className="hidden text-[11px] font-medium uppercase tracking-wider text-slate-400 sm:block">
          Workspace
        </p>
        <h1 className="truncate text-sm font-semibold text-slate-900 sm:text-base">{title}</h1>
      </div>

      <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 md:flex">
        <ShieldCheck className="h-3.5 w-3.5 text-brand-600" />
        <span className="text-xs font-medium text-slate-600">Authorized session</span>
      </div>

      <div className="flex items-center gap-3">
        <div className="hidden text-right sm:block">
          <p className="text-sm font-medium leading-tight text-slate-900">{user.name}</p>
          <p className="text-xs text-slate-500">
            {user.roles.map((role) => role.name).join(" · ")}
          </p>
        </div>
        <div className="grid h-9 w-9 place-items-center rounded-full bg-brand-600 text-xs font-semibold text-white">
          {initials(user.name)}
        </div>
<form action={logoutAction}>
  <Button type="submit" variant="ghost" size="icon" aria-label="Sign out">
    <LogOut className="h-4 w-4" />
  </Button>
</form>
      </div>
    </header>
  );
}