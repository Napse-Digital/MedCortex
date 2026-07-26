import { Inject, Injectable } from "@nestjs/common";
import type pino from "pino";
import { redactLogValue } from "../../logging/redaction.js";
import {
  CORTEXOS_API_LOGGER,
} from "../../modules/infrastructure/infrastructure.module.js";

export type IntegrationLogInput = {
  integration: string;
  operation: string;
  status: "started" | "ok" | "failed" | "skipped";
  requestId?: string | null;
  durationMs?: number;
  details?: Record<string, unknown>;
};

@Injectable()
export class ObservabilityService {
  constructor(
    @Inject(CORTEXOS_API_LOGGER)
    private readonly logger: pino.Logger
  ) {}

  logIntegration(input: IntegrationLogInput) {
    this.logger.info(
      {
        integration: input.integration,
        operation: input.operation,
        status: input.status,
        requestId: input.requestId || undefined,
        durationMs: input.durationMs,
        details: input.details
          ? redactLogValue(input.details)
          : undefined,
      },
      "Integration operation"
    );
  }
}
