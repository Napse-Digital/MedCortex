import { Controller, Get, Headers, Inject } from "@nestjs/common";
import { SkipResponseEnvelope } from "../../common/http/skip-envelope.decorator.js";
import { config, validateDiagnosticsConfig } from "../../config.js";
import { assertDiagnosticsAuthorization } from "./diagnostics-auth.js";
import { HealthDiagnosticsService } from "./health-diagnostics.service.js";

@Controller("health")
export class HealthController {
  constructor(
    @Inject(HealthDiagnosticsService)
    private readonly diagnostics: HealthDiagnosticsService
  ) {
    validateDiagnosticsConfig();
  }

  @Get()
  @SkipResponseEnvelope()
  getHealth() {
    return { ok: true };
  }

  @Get("diagnostics")
  @SkipResponseEnvelope()
  getDiagnostics(@Headers("authorization") authorization?: string) {
    assertDiagnosticsAuthorization(authorization, config.diagnosticsToken);
    return this.diagnostics.getDiagnostics();
  }
}
