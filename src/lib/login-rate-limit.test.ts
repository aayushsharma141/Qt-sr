import { beforeEach, describe, expect, it } from "vitest";
import {
  clearLoginAttempts,
  getLoginRateLimit,
  recordFailedLogin,
} from "./login-rate-limit";

describe("Admin login rate limiter", () => {
  const clientKey = "test-client-rate-limit";

  beforeEach(() => {
    clearLoginAttempts(clientKey);
  });

  it("allows the first four failed attempts and blocks on the fifth", () => {
    const start = 1_800_000_000_000;
    for (let i = 0; i < 4; i += 1) {
      expect(recordFailedLogin(clientKey, start + i).blocked).toBe(false);
    }

    const fifth = recordFailedLogin(clientKey, start + 5);
    expect(fifth.blocked).toBe(true);
    expect(fifth.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("keeps the client blocked until the lockout expires", () => {
    const start = 1_800_000_000_000;
    for (let i = 0; i < 5; i += 1) {
      recordFailedLogin(clientKey, start + i);
    }

    expect(getLoginRateLimit(clientKey, start + 60_000).blocked).toBe(true);
    expect(getLoginRateLimit(clientKey, start + 16 * 60_000).blocked).toBe(false);
  });

  it("clears failures after a successful login", () => {
    const start = 1_800_000_000_000;
    recordFailedLogin(clientKey, start);
    clearLoginAttempts(clientKey);
    expect(getLoginRateLimit(clientKey, start + 1).blocked).toBe(false);
  });
});
