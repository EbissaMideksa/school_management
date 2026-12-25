import { describe, expect, it } from "vitest";
import { signSessionToken, verifySessionToken } from "@/lib/auth/jwt";

describe("session tokens", () => {
  it("signs and verifies a session token", async () => {
    const token = await signSessionToken({ sub: "user-1", schoolId: "school-1" });
    expect(await verifySessionToken(token)).toEqual({ sub: "user-1", schoolId: "school-1" });
  });

  it("rejects a tampered token", async () => {
    const token = await signSessionToken({ sub: "user-1", schoolId: "school-1" });
    const tampered = `${token.slice(0, -2)}xx`;
    expect(await verifySessionToken(tampered)).toBeNull();
  });

  it("rejects malformed tokens", async () => {
    expect(await verifySessionToken("not-a-jwt")).toBeNull();
  });
});