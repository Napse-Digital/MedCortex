import { afterEach, describe, expect, it, vi } from "vitest";

const managedEnvironment = [
  "APP_ENV",
  "DATABASE_URL",
  "RATE_LIMIT_KEY_SECRET",
] as const;

const originalEnvironment = Object.fromEntries(
  managedEnvironment.map(name => [name, process.env[name]])
);

function restoreEnvironment() {
  for (const name of managedEnvironment) {
    const original = originalEnvironment[name];
    if (original === undefined) {
      delete process.env[name];
    } else {
      process.env[name] = original;
    }
  }
}

afterEach(() => {
  restoreEnvironment();
  vi.resetModules();
});

describe("security configuration", () => {
  it("rejects a non-local environment without a dedicated rate-limit secret", async () => {
    process.env.APP_ENV = "homolog";
    process.env.DATABASE_URL =
      "postgresql://unused:unused@127.0.0.1:1/unused";
    delete process.env.RATE_LIMIT_KEY_SECRET;
    vi.resetModules();

    await expect(import("./config.js")).rejects.toThrow(
      "RATE_LIMIT_KEY_SECRET must have at least 32 characters"
    );
  });

  it("keeps the documented fallback restricted to local development", async () => {
    process.env.APP_ENV = "local";
    process.env.DATABASE_URL =
      "postgresql://unused:unused@127.0.0.1:1/unused";
    delete process.env.RATE_LIMIT_KEY_SECRET;
    vi.resetModules();

    const { config } = await import("./config.js");

    expect(config.rateLimitKeySecret).toBe(
      "medcortex-local-rate-limit-key-change-me"
    );
  });
});
