import { describe, expect, it, vi } from "vitest";
import { config } from "../../config.js";
import type { HealthDiagnosticsService } from "./health-diagnostics.service.js";
import { HealthController } from "./health.controller.js";

describe("HealthController", () => {
  it("keeps the public liveness response minimal", () => {
    const controller = new HealthController({
      getDiagnostics: vi.fn(),
    } as unknown as HealthDiagnosticsService);

    expect(controller.getHealth()).toEqual({ ok: true });
    expect(Object.getOwnPropertyNames(HealthController.prototype)).not.toEqual(
      expect.arrayContaining([
        "getRedisHealth",
        "getPostgresHealth",
        "getQueuesHealth",
        "getWorkersHealth",
      ])
    );
  });

  it("only runs diagnostics after valid server-to-server authorization", async () => {
    const getDiagnostics = vi.fn().mockResolvedValue({ ok: true });
    const controller = new HealthController({
      getDiagnostics,
    } as unknown as HealthDiagnosticsService);

    expect(() => controller.getDiagnostics("Bearer wrong")).toThrow();
    expect(getDiagnostics).not.toHaveBeenCalled();

    await expect(
      controller.getDiagnostics(`Bearer ${config.diagnosticsToken}`)
    ).resolves.toEqual({ ok: true });
    expect(getDiagnostics).toHaveBeenCalledOnce();
  });
});
