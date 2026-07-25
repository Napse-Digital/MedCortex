import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { Redis } from "ioredis";
import { config } from "../../config.js";
import { HttpError } from "../../errors.js";
import type { CachePort } from "./cache.port.js";

function buildCacheRedisClient() {
  if (!config.redisUrl) return null;
  return new Redis(config.redisUrl, {
    keyPrefix: `${config.redisCachePrefix}:`,
    lazyConnect: true,
    maxRetriesPerRequest: 2,
  });
}

@Injectable()
export class RedisCacheService implements CachePort, OnModuleDestroy {
  private readonly redis = buildCacheRedisClient();

  private ensureRedis() {
    if (!this.redis) {
      throw new HttpError(503, "Cache Redis indisponível.", {
        errorCode: "cache_unavailable",
      });
    }
    return this.redis;
  }

  async get<T = unknown>(key: string): Promise<T | null> {
    const value = await this.ensureRedis().get(key);
    if (value === null) return null;
    return JSON.parse(value) as T;
  }

  async set<T = unknown>(
    key: string,
    value: T,
    ttlSeconds = config.cacheDefaultTtlSeconds
  ) {
    await this.ensureRedis().set(
      key,
      JSON.stringify(value),
      "EX",
      Math.max(Math.floor(ttlSeconds), 1)
    );
  }

  async del(keyOrPattern: string) {
    const redis = this.ensureRedis();
    if (!keyOrPattern.includes("*")) {
      return redis.del(keyOrPattern);
    }

    let cursor = "0";
    let deleted = 0;
    do {
      const [nextCursor, keys] = await redis.scan(
        cursor,
        "MATCH",
        keyOrPattern,
        "COUNT",
        100
      );
      cursor = nextCursor;
      if (keys.length) {
        deleted += await redis.del(...keys);
      }
    } while (cursor !== "0");

    return deleted;
  }

  async remember<T>(
    key: string,
    ttlSeconds: number,
    loader: () => Promise<T>
  ): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) return cached;

    const value = await loader();
    await this.set(key, value, ttlSeconds);
    return value;
  }

  async ping() {
    if (!this.redis) {
      return {
        configured: false,
        ok: false,
        prefix: config.redisCachePrefix,
      };
    }

    const startedAt = Date.now();
    const response = await this.redis.ping();
    return {
      configured: true,
      ok: response === "PONG",
      response,
      prefix: config.redisCachePrefix,
      durationMs: Date.now() - startedAt,
    };
  }

  async onModuleDestroy() {
    if (this.redis) {
      this.redis.disconnect();
    }
  }
}
