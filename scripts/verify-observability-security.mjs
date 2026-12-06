import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [
  healthController,
  diagnosticsAuth,
  edgeNginx,
  hostingerCompose,
  deployHomolog,
  deployProduction,
  httpApp,
  infrastructureModule,
  errorBoundary,
] = await Promise.all(
  [
    "apps/medcortex-api/src/modules/health/health.controller.ts",
    "apps/medcortex-api/src/modules/health/diagnostics-auth.ts",
    "deploy/nginx/nginx.conf",
    "deploy/hostinger/docker-compose.yml",
    ".github/workflows/deploy-homolog.yml",
    ".github/workflows/deploy-production.yml",
    "apps/medcortex-api/src/http-app.ts",
    "apps/medcortex-api/src/modules/infrastructure/infrastructure.module.ts",
    "apps/medcortex-web/src/components/ErrorBoundary.tsx",
  ].map(path => readFile(path, "utf8"))
);

assert.match(healthController, /return \{ ok: true \};/);
assert.match(healthController, /@Get\("diagnostics"\)/);
assert.doesNotMatch(
  healthController,
  /@Get\("(?:postgres|redis|queues|workers)"\)/
);
assert.match(diagnosticsAuth, /timingSafeEqual/);
assert.match(diagnosticsAuth, /createHash\("sha256"\)/);

const logFormat = edgeNginx.match(
  /log_format json_combined[\s\S]*?;\r?\n/
)?.[0];
assert.ok(logFormat, "Edge Nginx structured log format is missing.");
for (const sensitiveVariable of [
  "$remote_addr",
  "$request",
  "$request_uri",
  "$args",
  "$http_referer",
  "$http_user_agent",
]) {
  const escaped = sensitiveVariable.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  assert.doesNotMatch(
    logFormat,
    new RegExp(`${escaped}(?![a-z0-9_])`, "i"),
    `${sensitiveVariable} must not be persisted in the access log format.`
  );
}
assert.match(logFormat, /"\$uri"/);
assert.match(logFormat, /"\$request_method"/);

assert.match(
  hostingerCompose,
  /DIAGNOSTICS_TOKEN: \$\{DIAGNOSTICS_TOKEN:\?DIAGNOSTICS_TOKEN is required\}/
);
for (const workflow of [deployHomolog, deployProduction]) {
  assert.match(workflow, /secrets\.DIAGNOSTICS_TOKEN/);
  assert.match(workflow, /health\/diagnostics/);
  assert.doesNotMatch(
    workflow,
    /health\/(?:postgres|redis|queues|workers)/
  );
}

assert.match(httpApp, /createAppLogger\(config\.logLevel\)/);
assert.match(infrastructureModule, /createAppLogger\(config\.logLevel\)/);
assert.doesNotMatch(errorBoundary, /\.stack\b|error\?\.stack/);

process.stdout.write(
  "observability security: health, diagnostics, logs and UI fallback verified\n"
);
