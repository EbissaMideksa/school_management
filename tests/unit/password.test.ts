import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { passwordSchema } from "@/lib/validation";

describe("password hashing", () => {
  it("hashes and verifies a password", async () => {
    const hash = await hashPassword("Password123!");
    expect(hash).not.toBe("Password123!");
    expect(await verifyPassword("Password123!", hash)).toBe(true);
  });

  it("rejects an incorrect password", async () => {
    const hash = await hashPassword("Password123!");
    expect(await verifyPassword("WrongPassword123!", hash)).toBe(false);
  });

  it("enforces a strong password policy", () => {
    expect(passwordSchema.safeParse("Password123!").success).toBe(true);
    expect(passwordSchema.safeParse("short").success).toBe(false);
    expect(passwordSchema.safeParse("nouppercase123!").success).toBe(false);
    expect(passwordSchema.safeParse("NOLOWERCASE123!").success).toBe(false);
    expect(passwordSchema.safeParse("NoNumbers!!").success).toBe(false);
  });
});