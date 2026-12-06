import { afterEach, describe, expect, it, vi } from "vitest";

const managedEnvironment = [
  "APP_ENV",
  "DATABASE_URL",
  "RATE_LIMIT_KEY_SECRET",
  "DIAGNOSTICS_TOKEN",
  "PUBLIC_APP_ORIGIN",
  "PUBLIC_LANDING_ORIGIN",
  "PUBLIC_WA_ORIGIN",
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
    delete process.env.DIAGNOSTICS_TOKEN;
    vi.resetModules();

    const { config } = await import("./config.js");

    expect(config.rateLimitKeySecret).toBe(
      "medcortex-local-rate-limit-key-change-me"
    );
    expect(config.diagnosticsToken).toBe(
      "medcortex-local-diagnostics-token-change-me"
    );
  });

  it("rejects a non-local environment without a dedicated diagnostics token", async () => {
    process.env.APP_ENV = "homolog";
    process.env.DATABASE_URL =
      "postgresql://unused:unused@127.0.0.1:1/unused";
    process.env.RATE_LIMIT_KEY_SECRET =
      "test-rate-limit-key-secret-with-32-characters";
    process.env.PUBLIC_APP_ORIGIN = "https://app.example.test";
    process.env.PUBLIC_LANDING_ORIGIN = "https://example.test";
    process.env.PUBLIC_WA_ORIGIN = "https://wa.example.test";
    delete process.env.DIAGNOSTICS_TOKEN;
    vi.resetModules();

    const { validateDiagnosticsConfig } = await import("./config.js");

    expect(() => validateDiagnosticsConfig()).toThrow(
      "DIAGNOSTICS_TOKEN must have at least 32 characters"
    );
  });
});
