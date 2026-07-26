import { createHmac } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import { HttpError } from "../../errors.js";
import {
  RATE_LIMIT_KEY_SECRET,
  RATE_LIMIT_STORE,
  type RateLimitDimension,
  type RateLimitIdentifiers,
  type RateLimitPolicy,
  type RateLimitStore,
} from "./rate-limit.types.js";

@Injectable()
export class RateLimitService {
  constructor(
    @Inject(RATE_LIMIT_STORE)
    private readonly store: RateLimitStore,
    @Inject(RATE_LIMIT_KEY_SECRET)
    private readonly keySecret: string
  ) {}

  private bucketKey(
    scope: string,
    dimension: RateLimitDimension,
    identifier: string
  ) {
    const digest = createHmac("sha256", this.keySecret)
      .update(`${scope}:${dimension}:${identifier.trim().toLowerCase()}`)
      .digest("hex");
    return `${scope}:${dimension}:${digest}`;
  }

  async assertWithinLimit(
    policy: RateLimitPolicy,
    identifiers: RateLimitIdentifiers,
    now = new Date()
  ) {
    const dimensions = Object.entries(policy.limits) as Array<
      [RateLimitDimension, number]
    >;
    const buckets = dimensions.map(([dimension, maxRequests]) => {
      const identifier = identifiers[dimension];
      if (!identifier?.trim()) {
        throw new Error(
          `Rate limit identifier ${dimension} is required for ${policy.scope}.`
        );
      }
      return {
        dimension,
        maxRequests,
        bucketKey: this.bucketKey(policy.scope, dimension, identifier),
      };
    });

    const windowMs = policy.windowSeconds * 1_000;
    const windowStartedAt = new Date(
      Math.floor(now.getTime() / windowMs) * windowMs
    );
    const expiresAt = new Date(windowStartedAt.getTime() + windowMs);
    const results = await this.store.increment(
      buckets.map(bucket => bucket.bucketKey),
      windowStartedAt,
      expiresAt
    );
    const counts = new Map(
      results.map(result => [result.bucketKey, result.requestCount])
    );
    const hasIncompleteResult =
      results.length !== buckets.length ||
      buckets.some(bucket => !counts.has(bucket.bucketKey));

    if (hasIncompleteResult) {
      throw new HttpError(
        503,
        "Proteção contra abuso temporariamente indisponível.",
        {
          errorCode: "rate_limit_unavailable",
          category: "rate_limit",
        }
      );
    }

    const exceeded = buckets.some(
      bucket => counts.get(bucket.bucketKey)! > bucket.maxRequests
    );

    if (exceeded) {
      throw new HttpError(429, "Muitas tentativas. Aguarde e tente novamente.", {
        errorCode: "rate_limited",
        category: "rate_limit",
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((expiresAt.getTime() - now.getTime()) / 1_000)
        ),
      });
    }
  }
}
