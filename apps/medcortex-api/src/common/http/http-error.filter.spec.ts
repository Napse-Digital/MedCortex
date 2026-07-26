import type { ArgumentsHost } from "@nestjs/common";
import type { Request, Response } from "express";
import type pino from "pino";
import { describe, expect, it, vi } from "vitest";
import { HttpError } from "../../errors.js";
import { HttpErrorFilter } from "./http-error.filter.js";

function buildHttpContext() {
  const json = vi.fn();
  const response = {
    setHeader: vi.fn(),
    status: vi.fn().mockReturnThis(),
    json,
  } as unknown as Response;
  const request = {
    headers: {},
    method: "GET",
    url: "/provider/callback?token=very-secret-token",
    originalUrl: "/provider/callback?token=very-secret-token",
    requestId: "req-test",
  } as unknown as Request;
  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => request,
    }),
  } as unknown as ArgumentsHost;

  return { host, json, response };
}

describe("HttpErrorFilter", () => {
  it("does not expose internal messages, diagnostics or query credentials", () => {
    const logger = {
      error: vi.fn(),
      warn: vi.fn(),
    } as unknown as pino.Logger;
    const { host, json, response } = buildHttpContext();
    const filter = new HttpErrorFilter(logger);

    filter.catch(
      new HttpError(503, "provider failed with very-secret-token", {
        errorCode: "provider_failed",
        category: "integration",
        diagnostic: {
          authorization: "Bearer very-secret-token",
        },
      }),
      host
    );

    expect(response.status).toHaveBeenCalledWith(503);
    expect(logger.error).toHaveBeenCalledOnce();
    expect(logger.warn).not.toHaveBeenCalled();

    const responsePayload = JSON.stringify(json.mock.calls);
    const logPayload = JSON.stringify(
      (logger.error as unknown as ReturnType<typeof vi.fn>).mock.calls
    );

    expect(responsePayload).not.toContain("very-secret-token");
    expect(responsePayload).not.toContain("diagnostic");
    expect(logPayload).not.toContain("very-secret-token");
    expect(logPayload).toContain("/provider/callback");
    expect(logPayload).not.toContain("?token=");
  });

  it("uses warning severity for rejected client requests", () => {
    const logger = {
      error: vi.fn(),
      warn: vi.fn(),
    } as unknown as pino.Logger;
    const { host } = buildHttpContext();

    new HttpErrorFilter(logger).catch(
      new HttpError(401, "Credencial inválida.", {
        errorCode: "unauthorized",
      }),
      host
    );

    expect(logger.warn).toHaveBeenCalledOnce();
    expect(logger.error).not.toHaveBeenCalled();
  });
});
