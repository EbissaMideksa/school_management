import { describe, expect, it } from "vitest";
import { PERMISSION_CODES, resolvePermissionCodes } from "@/lib/permissions";

describe("permission resolution", () => {
  it("grants all role permissions", () => {
    const result = resolvePermissionCodes(["users.view", "settings.manage"], []);
    expect(result).toEqual(["settings.manage", "users.view"]);
  });

  it("applies user-level grants and revocations", () => {
    const result = resolvePermissionCodes(["users.view", "dashboard.view"], [
      { code: "users.create", effect: "GRANT" },
      { code: "dashboard.view", effect: "REVOKE" },
    ]);
    expect(result).toEqual(["users.create", "users.view"]);
  });

  it("ignores unknown permissions", () => {
    const result = resolvePermissionCodes(["not.a.permission"], [
      { code: "also.not.real", effect: "GRANT" },
    ]);
    expect(result).toEqual([]);
  });

  it("covers the full permission catalog", () => {
    expect(PERMISSION_CODES).toContain("users.update");
    expect(PERMISSION_CODES).toContain("settings.manage");
  });
});