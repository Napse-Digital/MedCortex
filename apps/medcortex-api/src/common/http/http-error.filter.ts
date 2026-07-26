import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
} from "@nestjs/common";
import type { Request, Response } from "express";
import type pino from "pino";
import { HttpError } from "../../errors.js";
import { getRequestId } from "./request-id.middleware.js";

function getSafeErrorDetails(error: unknown) {
  if (!(error instanceof HttpError)) return {};
  if (!error.details || typeof error.details !== "object") return {};

  const details = error.details as Record<string, unknown>;

  return {
    publicMessage:
      typeof details.publicMessage === "string" ? details.publicMessage : undefined,
    errorCode: typeof details.errorCode === "string" ? details.errorCode : undefined,
    category: typeof details.category === "string" ? details.category : undefined,
    issues: Array.isArray(details.issues) ? details.issues : undefined,
    diagnostic:
      details.diagnostic && typeof details.diagnostic === "object"
        ? details.diagnostic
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
    const message =
      error instanceof HttpError
        ? error.message
        : error instanceof HttpException
          ? getNestExceptionMessage(error)
          : "Não foi possível processar a requisição do serviço interno.";

    if (
      statusCode === 429 &&
      typeof safeDetails.retryAfterSeconds === "number"
    ) {
      response.setHeader(
        "Retry-After",
        String(Math.max(1, Math.ceil(safeDetails.retryAfterSeconds)))
      );
    }

    this.logger.error(
      {
        requestId,
        statusCode,
        error: error instanceof Error ? error.message : String(error),
        details: error instanceof HttpError ? error.details : undefined,
        path: request.originalUrl || request.url,
        method: request.method,
      },
      "Integrated backend request failed"
    );

    response.status(statusCode).json({
      ok: false,
      error: {
        code: getErrorCode(statusCode, safeDetails),
        message:
          typeof safeDetails.publicMessage === "string"
            ? safeDetails.publicMessage
            : message,
        details: safeDetails,
        requestId,
      },
    });
  }
}
