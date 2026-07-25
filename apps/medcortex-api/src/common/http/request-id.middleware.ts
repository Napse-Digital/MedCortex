import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { CORTEXOS_API_SERVICE_NAME } from "../../service-identity.js";

function normalizeHeaderValue(value: string | string[] | undefined) {
  const source = Array.isArray(value) ? value[0] : value;
  const normalized = String(source || "").trim();
  return normalized || null;
}

export function getRequestId(request: Request) {
  return (
    (request as Request & { requestId?: string }).requestId ||
    normalizeHeaderValue(request.headers["x-request-id"]) ||
    normalizeHeaderValue(request.headers["x-correlation-id"]) ||
    randomUUID()
  );
}

export function requestIdMiddleware(
  request: Request,
  response: Response,
  next: NextFunction
) {
  const requestId = getRequestId(request);
  (request as Request & { requestId?: string }).requestId = requestId;
  response.setHeader("X-Request-Id", requestId);
  response.setHeader("X-Backend-Service", CORTEXOS_API_SERVICE_NAME);
  next();
}
