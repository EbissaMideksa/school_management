"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  BarChart3,
  BookOpen,
  CalendarCheck,
  CreditCard,
  GraduationCap,
  KeyRound,
  Layers,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SessionUser } from "@/lib/auth/session";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  permission: string;
};

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, permission: "dashboard.view" },
  { href: "/students", label: "Students", icon: GraduationCap, permission: "students.view" },
  { href: "/teachers", label: "Teachers", icon: BookOpen, permission: "teachers.view" },
  { href: "/classes", label: "Classes", icon: Layers, permission: "classes.view" },
  { href: "/assessments", label: "Assessments", icon: Award, permission: "assessments.view" },
  { href: "/attendance", label: "Attendance", icon: CalendarCheck, permission: "attendance.view" },
  { href: "/fees", label: "Fees", icon: CreditCard, permission: "fees.view" },
  { href: "/reports", label: "Reports", icon: BarChart3, permission: "reports.view" },
  { href: "/users", label: "Users", icon: Users, permission: "users.view" },
  { href: "/roles", label: "Roles", icon: KeyRound, permission: "roles.view" },
  { href: "/settings", label: "Settings", icon: Settings, permission: "settings.view" },
];

type SidebarProps = {
  open: boolean;
  onClose: () => void;
  permissions: string[];
  user: SessionUser;
};

export function Sidebar({ open, onClose, permissions, user }: SidebarProps) {
  const pathname = usePathname();
  const items = NAV_ITEMS.filter((item) => permissions.includes(item.permission));

  return (
    <>
      {open ? (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      ) : null}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-ink-950 text-white transition-transform duration-200 lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-5">
          <Link href="/dashboard" className="flex items-center gap-3" onClick={onClose}>
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-brand-600 text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold leading-tight">School Management</p>
              <p className="text-xs text-slate-400">System workspace</p>
            </div>
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-white/5 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-4">
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Menu
          </p>
          {items.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-brand-600 text-white shadow-sm"
                    : "text-slate-300 hover:bg-white/5 hover:text-white",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="shrink-0 p-4">
          <div className="rounded-xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-brand-300" />
              <p className="text-xs font-semibold">Secure by design</p>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              Every request is authenticated and authorized on the server. Role changes apply
              immediately.
            </p>
            <p className="mt-3 text-[11px] text-slate-500">
              Signed in as {user.email}
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}