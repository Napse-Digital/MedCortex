import { createServer, type Server } from "node:http";
import helmet from "helmet";
import { afterEach, describe, expect, it } from "vitest";
import {
  API_CONTENT_SECURITY_POLICY,
  buildApiHelmetOptions,
  HTTP_SECURITY_HEADERS,
  permissionsPolicyMiddleware,
} from "./http-security-policy.js";

let server: Server | undefined;

afterEach(async () => {
  if (!server) return;
  await new Promise<void>((resolve, reject) => {
    server?.close(error => (error ? reject(error) : resolve()));
  });
  server = undefined;
});

async function requestHeaders(environment: "local" | "homolog") {
  const helmetMiddleware = helmet(buildApiHelmetOptions(environment));

  server = createServer((request, response) => {
    helmetMiddleware(request, response, error => {
      if (error) {
        response.statusCode = 500;
        response.end();
        return;
      }

      permissionsPolicyMiddleware(
        request as never,
        response as never,
        () => response.end("ok")
      );
    });
  });

  await new Promise<void>((resolve, reject) => {
    server?.listen(0, "127.0.0.1", () => resolve());
    server?.once("error", reject);
  });

  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Test HTTP server did not expose a TCP address.");
  }

  const response = await fetch(`http://127.0.0.1:${address.port}`);
  return response.headers;
}

describe("API HTTP security policy", () => {
  it("applies the complete production header set", async () => {
    const headers = await requestHeaders("homolog");

    expect(headers.get("content-security-policy")).toBe(
      API_CONTENT_SECURITY_POLICY
    );
    expect(headers.get("strict-transport-security")).toBe(
      HTTP_SECURITY_HEADERS.hsts
    );
    expect(headers.get("x-frame-options")).toBe(
      HTTP_SECURITY_HEADERS.frameOptions
    );
    expect(headers.get("x-content-type-options")).toBe(
      HTTP_SECURITY_HEADERS.contentTypeOptions
    );
    expect(headers.get("referrer-policy")).toBe(
      HTTP_SECURITY_HEADERS.referrerPolicy
    );
    expect(headers.get("permissions-policy")).toBe(
      HTTP_SECURITY_HEADERS.permissionsPolicy
    );
    expect(headers.get("x-powered-by")).toBeNull();
  });

  it("does not pin localhost through HSTS during development", async () => {
    const headers = await requestHeaders("local");

    expect(headers.get("strict-transport-security")).toBeNull();
    expect(headers.get("content-security-policy")).toBe(
      API_CONTENT_SECURITY_POLICY
    );
  });
});
