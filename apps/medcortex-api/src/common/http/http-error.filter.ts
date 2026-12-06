import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
} from "@nestjs/common";
import type { Request, Response } from "express";
import type pino from "pino";
import { HttpError } from "../../errors.js";
import {
  safeErrorMetadata,
  sanitizeRequestPath,
} from "../../logging/redaction.js";
import { getRequestId } from "./request-id.middleware.js";

function sanitizeValidationIssues(value: unknown, depth = 0): unknown {
  if (depth > 6) return undefined;
  if (typeof value === "string") return value.slice(0, 256);
  if (Array.isArray(value)) {
    return value
      .map(item => sanitizeValidationIssues(item, depth + 1))
      .filter(item => item !== undefined);
  }
  if (!value || typeof value !== "object") return undefined;

  const source = value as Record<string, unknown>;
  const output: Record<string, unknown> = {};
  for (const key of ["errors", "properties", "items"]) {
    const sanitized = sanitizeValidationIssues(source[key], depth + 1);
    if (sanitized !== undefined) output[key] = sanitized;
  }

  if (source.properties && typeof source.properties === "object") {
    output.properties = Object.fromEntries(
      Object.entries(source.properties as Record<string, unknown>)
        .filter(([key]) => /^[a-z0-9_.-]{1,80}$/i.test(key))
        .map(([key, nested]) => [
          key,
          sanitizeValidationIssues(nested, depth + 1),
        ])
        .filter((entry): entry is [string, unknown] => entry[1] !== undefined)
    );
  }

  if (source.items && typeof source.items === "object") {
    output.items = Object.fromEntries(
      Object.entries(source.items as Record<string, unknown>)
        .filter(([key]) => /^\d{1,6}$/.test(key))
        .map(([key, nested]) => [
          key,
          sanitizeValidationIssues(nested, depth + 1),
        ])
        .filter((entry): entry is [string, unknown] => entry[1] !== undefined)
    );
  }

  return output;
}

function getSafeErrorDetails(error: unknown) {
  if (!(error instanceof HttpError)) return {};
  if (!error.details || typeof error.details !== "object") return {};

  const details = error.details as Record<string, unknown>;

  return {
    publicMessage:
      typeof details.publicMessage === "string" ? details.publicMessage : undefined,
    errorCode: typeof details.errorCode === "string" ? details.errorCode : undefined,
    category: typeof details.category === "string" ? details.category : undefined,
    issues:
      details.category === "validation"
        ? sanitizeValidationIssues(details.issues)
        : undefined,
    retryAfterSeconds:
      typeof details.retryAfterSeconds === "number"
        ? details.retryAfterSeconds
        : undefined,
  };
}

function getNestExceptionMessage(error: HttpException) {
  const response = error.getResponse();
  if (typeof response === "string") return response;
  if (!response || typeof response !== "object") return error.message;

  const payload = response as Record<string, unknown>;
  if (typeof payload.message === "string") return payload.message;
  if (Array.isArray(payload.message)) return payload.message.join(", ");
  if (typeof payload.error === "string") return payload.error;
  return error.message;
}

function getErrorCode(statusCode: number, details: Record<string, unknown>) {
  if (typeof details.errorCode === "string") return details.errorCode;
  if (typeof details.category === "string") return details.category;
  if (statusCode === 400) return "bad_request";
  if (statusCode === 401) return "unauthorized";
  if (statusCode === 403) return "forbidden";
  if (statusCode === 404) return "not_found";
  if (statusCode === 429) return "rate_limited";
  return "internal_error";
}

@Catch()
export class HttpErrorFilter implements ExceptionFilter {
  constructor(private readonly logger: pino.Logger) {}

  catch(error: unknown, host: ArgumentsHost) {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();
    const requestId = getRequestId(request);
    const statusCode =
      error instanceof HttpError
        ? error.statusCode
        : error instanceof HttpException
          ? error.getStatus()
          : 500;
    const safeDetails = getSafeErrorDetails(error);
    const internalFallback =
      "Não foi possível processar a requisição do serviço interno.";
    const candidateMessage =
      error instanceof HttpError
        ? error.message
        : error instanceof HttpException
          ? getNestExceptionMessage(error)
          : internalFallback;
    const message = statusCode >= 500 ? internalFallback : candidateMessage;

    if (
      statusCode === 429 &&
      typeof safeDetails.retryAfterSeconds === "number"
    ) {
      response.setHeader(
        "Retry-After",
        String(Math.max(1, Math.ceil(safeDetails.retryAfterSeconds)))
      );
    }

    const logContext = {
      requestId,
      statusCode,
      error: safeErrorMetadata(error),
      path: sanitizeRequestPath(request.originalUrl || request.url),
      method: request.method,
    };
    if (statusCode >= 500) {
      this.logger.error(logContext, "Integrated backend request failed");
    } else {
      this.logger.warn(logContext, "Integrated backend request rejected");
    }

    response.status(statusCode).json({
      ok: false,
      error: {
        code: getErrorCode(statusCode, safeDetails),
        message:
          typeof safeDetails.publicMessage === "string"
            ? safeDetails.publicMessage
            : message,
        details: {
          errorCode: safeDetails.errorCode,
          category: safeDetails.category,
          issues: safeDetails.issues,
          retryAfterSeconds: safeDetails.retryAfterSeconds,
        },
        requestId,
      },
    });
  }
}
