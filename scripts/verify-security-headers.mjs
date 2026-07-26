import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  API_CONTENT_SECURITY_POLICY,
  HTTP_SECURITY_HEADERS,
  WEB_CONTENT_SECURITY_POLICY,
} from "../apps/medcortex-api/dist/common/security/http-security-policy.js";

const vercel = JSON.parse(await readFile("vercel.json", "utf8"));
const edgeHeaders = await readFile(
  "deploy/nginx/snippets/security-headers.conf",
  "utf8"
);
const apiCacheControl = await readFile(
  "deploy/nginx/snippets/api-cache-control.conf",
  "utf8"
);
const edgeApiHeaders = await readFile(
  "deploy/nginx/snippets/api-security-headers.conf",
  "utf8"
);
const runtimeApiHeaders = await readFile(
  "docker/api-security-headers.conf",
  "utf8"
);
const runtimeHeaders = await readFile(
  "docker/security-headers.conf",
  "utf8"
);
const runtimeNginx = await readFile("docker/nginx.conf", "utf8");
const dockerfile = await readFile("Dockerfile", "utf8");
const sourceIndex = await readFile("apps/medcortex-web/index.html", "utf8");
const builtThemeInitializer = await readFile(
  "apps/medcortex-web/dist/public/theme-init.js",
  "utf8"
);

const expected = {
  "Content-Security-Policy": WEB_CONTENT_SECURITY_POLICY,
  "Permissions-Policy": HTTP_SECURITY_HEADERS.permissionsPolicy,
  "Referrer-Policy": HTTP_SECURITY_HEADERS.referrerPolicy,
  "Strict-Transport-Security": HTTP_SECURITY_HEADERS.hsts,
  "X-Content-Type-Options": HTTP_SECURITY_HEADERS.contentTypeOptions,
  "X-Frame-Options": HTTP_SECURITY_HEADERS.frameOptions,
};

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function readNginxHeader(source, name) {
  const match = source.match(
    new RegExp(
      `add_header\\s+${escapeRegex(name)}\\s+"([^"]+)"\\s+always;`
    )
  );
  return match?.[1];
}

const vercelApiSecurityRoute = vercel.routes.find(
  route =>
    route.src === "/api/(.*)" && route.continue === true && route.headers
);
const vercelWebSecurityRoute = vercel.routes.find(
  route =>
    route.src === "/((?!api(?:/|$)).*)" &&
    route.continue === true &&
    route.headers
);
assert.ok(vercelApiSecurityRoute, "Vercel API security header route is missing.");
assert.ok(vercelWebSecurityRoute, "Vercel web security header route is missing.");

for (const [name, value] of Object.entries(expected)) {
  assert.equal(
    vercelWebSecurityRoute.headers[name],
    value,
    `Vercel web ${name} diverged from the canonical policy.`
  );
  assert.equal(
    readNginxHeader(edgeHeaders, name),
    value,
    `Edge Nginx ${name} diverged from the canonical policy.`
  );

  if (name !== "Strict-Transport-Security") {
    assert.equal(
      readNginxHeader(runtimeHeaders, name),
      value,
      `Runtime Nginx ${name} diverged from the canonical policy.`
    );
  }

  const apiValue =
    name === "Content-Security-Policy"
      ? API_CONTENT_SECURITY_POLICY
      : value;
  assert.equal(
    vercelApiSecurityRoute.headers[name],
    apiValue,
    `Vercel API ${name} diverged from the canonical policy.`
  );
  assert.equal(
    readNginxHeader(edgeApiHeaders, name),
    apiValue,
    `Edge Nginx API ${name} diverged from the canonical policy.`
  );

  if (name !== "Strict-Transport-Security") {
    assert.equal(
      readNginxHeader(runtimeApiHeaders, name),
      apiValue,
      `Runtime Nginx API ${name} diverged from the canonical policy.`
    );
  }
}

assert.equal(
  readNginxHeader(runtimeHeaders, "Strict-Transport-Security"),
  undefined,
  "The HTTP-only runtime must not pin HSTS before the TLS edge."
);
assert.equal(
  readNginxHeader(runtimeApiHeaders, "Strict-Transport-Security"),
  undefined,
  "The HTTP-only API proxy must not pin HSTS before the TLS edge."
);
assert.match(
  apiCacheControl,
  /include \/etc\/nginx\/snippets\/api-security-headers\.conf;/
);
assert.match(apiCacheControl, /proxy_hide_header Content-Security-Policy;/);
assert.equal(
  (
    runtimeNginx.match(
      /include \/etc\/nginx\/snippets\/security-headers\.conf;/g
    ) || []
  ).length,
  2,
  "Every runtime web location must include the web security header snippet."
);
assert.equal(
  (
    runtimeNginx.match(
      /include \/etc\/nginx\/snippets\/api-security-headers\.conf;/g
    ) || []
  ).length,
  2,
  "Every runtime API location must include the API security header snippet."
);
assert.match(
  dockerfile,
  /COPY docker\/security-headers\.conf \/etc\/nginx\/snippets\/security-headers\.conf/
);
assert.match(
  dockerfile,
  /COPY docker\/api-security-headers\.conf \/etc\/nginx\/snippets\/api-security-headers\.conf/
);
assert.match(sourceIndex, /<script src="\/theme-init\.js"><\/script>/);
assert.doesNotMatch(
  sourceIndex,
  /<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/i,
  "Inline scripts would require an unsafe CSP exception or a nonce/hash."
);
assert.match(builtThemeInitializer, /localStorage\.getItem\("cc_theme"\)/);
assert.doesNotMatch(
  WEB_CONTENT_SECURITY_POLICY,
  /script-src[^;]*'unsafe-inline'/
);
assert.match(
  WEB_CONTENT_SECURITY_POLICY,
  /connect-src[^;]*https:\/\/wa\.cliniccortex\.com\.br/
);
assert.match(
  WEB_CONTENT_SECURITY_POLICY,
  /connect-src[^;]*https:\/\/wa-hml\.cliniccortex\.com\.br/
);

process.stdout.write(
  "security headers: API policy, Nginx, Vercel and CSP assets verified\n"
);
