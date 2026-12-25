import { z } from "zod";

export const passwordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters.")
  .max(128, "Password is too long.")
  .regex(/[a-z]/, "Password must include a lowercase letter.")
  .regex(/[A-Z]/, "Password must include an uppercase letter.")
  .regex(/\d/, "Password must include a number.");

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(3).max(254).email("Enter a valid email address."),
  password: z.string().min(1).max(200),
});

export const createUserSchema = z.object({
  firstName: z.string().trim().min(2, "First name is required.").max(80),
  lastName: z.string().trim().min(2, "Last name is required.").max(80),
  email: z.string().trim().toLowerCase().min(3).max(254).email("Enter a valid email address."),
  password: passwordSchema,
  phone: z.string().trim().max(40).optional(),
  roleCodes: z.array(z.string().min(1)).min(1, "Select at least one role.").max(5),
});

export const schoolProfileSchema = z.object({
  name: z.string().trim().min(2, "School name is required.").max(120),
  code: z.string().trim().min(2, "School code is required.").max(20).regex(/^[A-Z0-9-]+$/, "Use uppercase letters, numbers or hyphens."),
  address: z.string().trim().max(500).optional(),
  phone: z.string().trim().max(40).optional(),
  email: z.string().trim().email("Enter a valid email address.").optional().or(z.literal("")),
  timezone: z.string().trim().min(1).max(64),
  currency: z.string().trim().length(3).regex(/^[A-Za-z]{3}$/, "Use a three-letter currency code."),
});

export const updateUserStatusSchema = z.object({
  userId: z.string().uuid("Invalid user."),
  status: z.enum(["ACTIVE", "INACTIVE"]),
});