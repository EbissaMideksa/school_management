"use client";

import { useActionState } from "react";
import { createUserAction } from "@/app/(dashboard)/users/actions";
import type { UserActionState } from "@/app/(dashboard)/users/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type RoleOption = { id: string; code: string; name: string };

const initialState: UserActionState = { ok: false, message: "" };

export function CreateUserForm({ roles }: { roles: RoleOption[] }) {
  const [state, formAction, pending] = useActionState(createUserAction, initialState);
  const error = (field: string) => state.fieldErrors?.[field];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Add user</CardTitle>
        <p className="text-sm text-slate-500">Create an account and assign one or more roles.</p>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-4">
          <div>
            <label htmlFor="firstName" className="mb-1 block text-sm font-medium text-slate-700">
              First name
            </label>
            <input
              id="firstName"
              name="firstName"
              required
              aria-invalid={Boolean(error("firstName"))}
              className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
            {error("firstName") ? (
              <p className="mt-1 text-xs text-rose-600">{error("firstName")}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="lastName" className="mb-1 block text-sm font-medium text-slate-700">
              Last name
            </label>
            <input
              id="lastName"
              name="lastName"
              required
              aria-invalid={Boolean(error("lastName"))}
              className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
            {error("lastName") ? (
              <p className="mt-1 text-xs text-rose-600">{error("lastName")}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="email" className="mb-1 block text-sm font-medium text-slate-700">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              aria-invalid={Boolean(error("email"))}
              className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
            {error("email") ? (
              <p className="mt-1 text-xs text-rose-600">{error("email")}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="phone" className="mb-1 block text-sm font-medium text-slate-700">
              Phone <span className="text-slate-400">(optional)</span>
            </label>
            <input
              id="phone"
              name="phone"
              maxLength={40}
              className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1 block text-sm font-medium text-slate-700">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              minLength={10}
              autoComplete="new-password"
              aria-invalid={Boolean(error("password"))}
              className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
            <p className="mt-1 text-xs text-slate-500">
              At least 10 characters, including an uppercase letter, lowercase letter and number.
            </p>
            {error("password") ? (
              <p className="mt-1 text-xs text-rose-600">{error("password")}</p>
            ) : null}
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-medium text-slate-700">Roles</legend>
            <div className="space-y-2">
              {roles.map((role) => (
                <label
                  key={role.id}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  <input
                    type="checkbox"
                    name="roleCodes"
                    value={role.code}
                    className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                  />
                  <span>
                    {role.name}
                    <span className="ml-2 text-xs text-slate-400">{role.code}</span>
                  </span>
                </label>
              ))}
            </div>
            {error("roleCodes") ? (
              <p className="mt-1 text-xs text-rose-600">{error("roleCodes")}</p>
            ) : null}
          </fieldset>

          {state.message ? (
            <p
              role="status"
              className={`rounded-xl px-3 py-2 text-sm ${
                state.ok
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-rose-50 text-rose-700"
              }`}
            >
              {state.message}
            </p>
          ) : null}

          <Button type="submit" disabled={pending} className="w-full">
            {pending ? "Creating..." : "Create user"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}