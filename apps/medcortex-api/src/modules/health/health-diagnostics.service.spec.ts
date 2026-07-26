import { describe, expect, it } from "vitest";
import type { RedisCacheService } from "../cache/redis-cache.service.js";
import type { QueueService } from "../queues/queue.service.js";
import type { PostgresDatabase } from "../persistence/postgres/postgres.database.js";
import { HealthDiagnosticsService } from "./health-diagnostics.service.js";

describe("HealthDiagnosticsService", () => {
  it("reports dependency state without returning connection details", async () => {
    const cache = {
      ping: async () => ({
        configured: true,
        ok: true,
        response: "PONG",
        prefix: "sensitive-prefix",
        durationMs: 2,
      }),
    } as unknown as RedisCacheService;
    const queues = {
      getQueuesStatus: async (names: readonly string[]) =>
        names.map(queueName => ({
          queueName,
          configured: true,
          counts: { waiting: 0, failed: 0 },
          oldestJobAgeMs: null,
        })),
    } as unknown as QueueService;
    const postgres = {
      ping: async () => ({
        ok: true,
        provider: "postgresql",
        latencyMs: 3,
      }),
    } as unknown as PostgresDatabase;

    const diagnostics = await new HealthDiagnosticsService(
      cache,
      queues,
      postgres
    ).getDiagnostics();
    const serialized = JSON.stringify(diagnostics);

    expect(diagnostics.ok).toBe(true);
    expect(diagnostics.dependencies.postgres.status).toBe("ok");
    expect(diagnostics.dependencies.redis.status).toBe("ok");
    expect(diagnostics.dependencies.queues.status).toBe("ok");
    expect(serialized).not.toContain("sensitive-prefix");
    expect(serialized).not.toContain("PONG");
    expect(serialized).not.toContain("DATABASE_URL");
    expect(serialized).not.toContain("REDIS_URL");
  });

  it("degrades to status-only errors and never reflects failure messages", async () => {
    const cache = {
      ping: async () => {
        throw new Error("redis://user:password@private-host");
      },
    } as unknown as RedisCacheService;
    const queues = {
      getQueuesStatus: async () => {
        throw new Error("queue secret payload");
      },
    } as unknown as QueueService;
    const postgres = {
      ping: async () => {
        throw new Error("postgresql://user:password@private-host");
      },
    } as unknown as PostgresDatabase;

    const diagnostics = await new HealthDiagnosticsService(
      cache,
      queues,
      postgres
    ).getDiagnostics();
    const serialized = JSON.stringify(diagnostics);

    expect(diagnostics.ok).toBe(false);
    expect(diagnostics.dependencies.postgres.status).toBe("error");
    expect(serialized).not.toContain("private-host");
    expect(serialized).not.toContain("secret payload");
    expect(serialized).not.toContain("password");
  });
});
