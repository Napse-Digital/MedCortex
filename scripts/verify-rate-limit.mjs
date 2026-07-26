import assert from "node:assert/strict";
import pg from "pg";
import { HttpError } from "../apps/medcortex-api/dist/errors.js";
import { PostgresRateLimitStore } from "../apps/medcortex-api/dist/modules/security/postgres-rate-limit.store.js";
import { RateLimitService } from "../apps/medcortex-api/dist/modules/security/rate-limit.service.js";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL is required for the rate limit integration test.");
}

const client = new pg.Client({ connectionString: databaseUrl });
await client.connect();

try {
  await client.query("begin");
  const database = {
    query: (text, values = []) => client.query(text, values),
  };
  const store = new PostgresRateLimitStore(database);
  const service = new RateLimitService(
    store,
    "integration-rate-limit-key-at-least-32"
  );
  const policy = {
    scope: "integration.auth.login",
    windowSeconds: 900,
    limits: { account: 5, ip: 20 },
  };
  const identifiers = {
    account: "rate-limit@example.test",
    ip: "203.0.113.10",
  };
  const now = new Date("2026-07-25T12:07:15.000Z");

  for (let attempt = 0; attempt < 5; attempt += 1) {
    await service.assertWithinLimit(policy, identifiers, now);
  }

  let blocked;
  try {
    await service.assertWithinLimit(policy, identifiers, now);
  } catch (error) {
    blocked = error;
  }
  assert.ok(blocked instanceof HttpError);
  assert.equal(blocked.statusCode, 429);

  const buckets = await client.query(
    `select bucket_key, request_count
     from request_rate_limit_buckets
     where bucket_key like 'integration.auth.login:%'
     order by bucket_key`
  );
  assert.equal(buckets.rowCount, 2);
  assert.ok(buckets.rows.every(row => Number(row.request_count) === 6));
  assert.ok(
    buckets.rows.every(
      row =>
        !String(row.bucket_key).includes(identifiers.account) &&
        !String(row.bucket_key).includes(identifiers.ip)
    )
  );

  process.stdout.write(
    "rate limit integration: atomic account/IP buckets and 429 verified\n"
  );
} finally {
  await client.query("rollback").catch(() => undefined);
  await client.end();
}
