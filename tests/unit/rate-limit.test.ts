import { beforeEach, describe, expect, it } from "vitest";
import {
  clearRateLimits,
  isRateLimited,
  registerFailedAttempt,
  resetRateLimit,
} from "@/lib/auth/rate-limit";

describe("login rate limiting", () => {
  beforeEach(() => {
    clearRateLimits();
  });

  it("allows attempts below the threshold", () => {
    for (let index = 0; index < 4; index += 1) registerFailedAttempt("ip:user");
    expect(isRateLimited("ip:user")).toBe(false);
  });

  it("blocks attempts after the threshold", () => {
    for (let index = 0; index < 5; index += 1) registerFailedAttempt("ip:user");
    expect(isRateLimited("ip:user")).toBe(true);
  });

  it("resets a key after a successful sign-in", () => {
    registerFailedAttempt("ip:user");
    resetRateLimit("ip:user");
    expect(isRateLimited("ip:user")).toBe(false);
  });
});