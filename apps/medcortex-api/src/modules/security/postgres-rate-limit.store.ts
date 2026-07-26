import { Injectable } from "@nestjs/common";
import { PostgresDatabase } from "../persistence/postgres/postgres.database.js";
import type {
  RateLimitBucketResult,
  RateLimitStore,
} from "./rate-limit.types.js";

@Injectable()
export class PostgresRateLimitStore implements RateLimitStore {
  constructor(private readonly database: PostgresDatabase) {}

  async increment(
    bucketKeys: string[],
    windowStartedAt: Date,
    expiresAt: Date
  ) {
    const result = await this.database.query<{
      bucket_key: string;
      request_count: number;
    }>(
      `with purged as (
         delete from request_rate_limit_buckets
         where expires_at <= now()
       ),
       incremented as (
         insert into request_rate_limit_buckets(
           bucket_key, window_started_at, request_count, expires_at
         )
         select bucket_key, $2::timestamptz, 1, $3::timestamptz
         from unnest($1::text[]) as bucket_key
         on conflict (bucket_key, window_started_at)
         do update set
           request_count = request_rate_limit_buckets.request_count + 1,
           expires_at = greatest(
             request_rate_limit_buckets.expires_at,
             excluded.expires_at
           )
         returning bucket_key, request_count
       )
       select bucket_key, request_count from incremented`,
      [bucketKeys, windowStartedAt.toISOString(), expiresAt.toISOString()]
    );

    return result.rows.map(
      row =>
        ({
          bucketKey: row.bucket_key,
          requestCount: Number(row.request_count),
        }) satisfies RateLimitBucketResult
    );
  }
}
