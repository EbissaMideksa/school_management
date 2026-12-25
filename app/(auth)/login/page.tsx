export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { CalendarDays, CheckCircle2, ShieldCheck, Users } from "lucide-react";
import { getSession } from "@/lib/auth/session";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  const session = await getSession();
  if (session) redirect("/dashboard");

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden bg-ink-950 px-12 py-10 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-brand-600/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-24 h-96 w-96 rounded-full bg-brand-500/10 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-brand-600 text-white">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold">School Management System</p>
            <p className="text-xs text-slate-400">One platform. Every school operation.</p>
          </div>
        </div>

        <div className="relative max-w-lg py-12">
          <p className="text-sm font-medium text-brand-300">Operations, simplified.</p>
          <h1 className="mt-3 text-4xl font-semibold leading-tight tracking-tight">
            Manage the school day, the academic year and every record in one place.
          </h1>
          <p className="mt-4 text-slate-300">
            A modular, secure platform connecting students, staff, attendance, examinations,
            finance and communication through a single source of truth.
          </p>

          <ul className="mt-8 space-y-3">
            {[
              "One permanent student identity with academic history preserved by year",
              "Role-based access with server-side authorization on every action",
              "Auditable financial, academic and administrative workflows",
            ].map((item) => (
              <li key={item} className="flex items-start gap-3 text-sm text-slate-300">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-center gap-4 text-xs text-slate-400">
          <span className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-brand-400" /> RBAC + audit trail
          </span>
          <span className="h-px flex-1 bg-white/10" />
          <span className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-brand-400" /> Modular monolith
          </span>
        </div>
      </section>

      <section className="flex items-center justify-center bg-slate-50 px-5 py-10 sm:px-10 lg:px-16">
        <LoginForm />
      </section>
    </main>
  );
}