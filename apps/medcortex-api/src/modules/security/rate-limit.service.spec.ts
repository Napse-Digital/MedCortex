import { describe, expect, it } from "vitest";
import { HttpError } from "../../errors.js";
import { RateLimitService } from "./rate-limit.service.js";
import type { RateLimitStore } from "./rate-limit.types.js";

class RecordingStore implements RateLimitStore {
  readonly calls: Array<{ bucketKeys: string[]; start: Date; end: Date }> = [];
  counts: number[] = [];

  async increment(bucketKeys: string[], start: Date, end: Date) {
    this.calls.push({ bucketKeys, start, end });
    return bucketKeys.map((bucketKey, index) => ({
      bucketKey,
      requestCount: this.counts[index] ?? 1,
    }));
  }
}

const policy = {
  scope: "auth.login",
  windowSeconds: 900,
  limits: { account: 5, ip: 20 },
} as const;
const testKeySecret = "test-rate-limit-key-secret-at-least-32";

describe("RateLimitService", () => {
  it("hashes identifiers and aligns buckets to a fixed window", async () => {
    const store = new RecordingStore();
    const service = new RateLimitService(store, testKeySecret);
    const now = new Date("2026-07-25T12:07:15.000Z");

    await service.assertWithinLimit(
      policy,
      { account: "User@Example.test", ip: "203.0.113.10" },
      now
    );

    expect(store.calls[0].bucketKeys).toHaveLength(2);
    expect(store.calls[0].bucketKeys.join(":")).not.toContain(
      "user@example.test"
    );
    expect(store.calls[0].bucketKeys.join(":")).not.toContain("203.0.113.10");
    expect(store.calls[0].start.toISOString()).toBe(
      "2026-07-25T12:00:00.000Z"
    );
    expect(store.calls[0].end.toISOString()).toBe(
      "2026-07-25T12:15:00.000Z"
    );
  });

  it("rejects when any configured dimension exceeds its limit", async () => {
    const store = new RecordingStore();
    store.counts = [6, 1];
    const service = new RateLimitService(store, testKeySecret);

    await expect(
      service.assertWithinLimit(
        policy,
        { account: "user@example.test", ip: "203.0.113.10" },
        new Date("2026-07-25T12:07:15.000Z")
      )
    ).rejects.toMatchObject<HttpError>({
      statusCode: 429,
      details: {
        errorCode: "rate_limited",
        retryAfterSeconds: 465,
      },
    });
  });

  it("fails closed when a required identifier is absent", async () => {
    const service = new RateLimitService(
      new RecordingStore(),
      testKeySecret
    );

    await expect(
      service.assertWithinLimit(policy, {
        account: "user@example.test",
      })
    ).rejects.toThrow("Rate limit identifier ip is required");
  });

  it("fails closed when the store returns incomplete counters", async () => {
    const store: RateLimitStore = {
      increment: async () => [],
    };
    const service = new RateLimitService(store, testKeySecret);

    await expect(
      service.assertWithinLimit(policy, {
        account: "user@example.test",
        ip: "203.0.113.10",
      })
    ).rejects.toMatchObject<HttpError>({
      statusCode: 503,
      details: {
        errorCode: "rate_limit_unavailable",
        category: "rate_limit",
      },
    });
  });
});
