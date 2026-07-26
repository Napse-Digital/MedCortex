import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Inject,
  Param,
  Post,
  Query,
  Req,
} from "@nestjs/common";
import type { Request } from "express";
import { z } from "zod";
import { SkipResponseEnvelope } from "../../../common/http/skip-envelope.decorator.js";
import { getTrustedClientIp } from "../../../common/security/client-ip.js";
import { batchQuerySchema } from "../../../common/validation/schemas.js";
import { ZodValidationPipe } from "../../../common/validation/zod.pipe.js";
import { HttpError } from "../../../errors.js";
import { extractSignatureHeader, WhatsAppService } from "../service.js";
import { WHATSAPP_SERVICE } from "../whatsapp.tokens.js";
import { AuthService } from "../../auth/application/auth.service.js";
import { RateLimitService } from "../../security/rate-limit.service.js";
import { RATE_LIMIT_POLICIES } from "../../security/rate-limit.types.js";

const onboardingSessionBodySchema = z.object({
  clinicId: z.string().trim().min(1),
  clinicName: z.string().trim().nullable().optional(),
});

const connectionStatusQuerySchema = z.object({
  clinicId: z.string().trim().min(1),
});

const completeOnboardingBodySchema = z.object({
  connectionId: z.string().trim().min(1),
  state: z.string().trim().min(1),
  authorizationCode: z.string().trim().nullable().optional(),
  accessToken: z.string().trim().nullable().optional(),
  businessAccountId: z.string().trim().nullable().optional(),
  wabaId: z.string().trim().nullable().optional(),
  phoneNumberId: z.string().trim().nullable().optional(),
  displayPhoneNumber: z.string().trim().nullable().optional(),
  verifiedName: z.string().trim().nullable().optional(),
  grantedScopes: z.array(z.string().trim()).nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).nullable().optional(),
  tokenExpiresAt: z.string().trim().nullable().optional(),
  tokenExpiresInSeconds: z.number().finite().positive().nullable().optional(),
});

const sendMessageBodySchema = z.object({
  sourceMessageId: z.string().trim().min(1),
  originJobId: z.string().trim().min(1),
  agentRunId: z.string().trim().min(1),
  text: z.string().trim().min(1),
});

type OnboardingSessionBody = z.infer<typeof onboardingSessionBodySchema>;
type ConnectionStatusQuery = z.infer<typeof connectionStatusQuerySchema>;
type CompleteOnboardingBody = z.infer<typeof completeOnboardingBodySchema>;
type BatchQuery = z.infer<typeof batchQuerySchema>;
type SendMessageBody = z.infer<typeof sendMessageBodySchema>;

function toUrlSearchParams(query: Record<string, unknown>) {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(query)) {
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item !== undefined && item !== null) params.append(key, String(item));
      }
      continue;
    }

    if (value !== undefined && value !== null) {
      params.set(key, String(value));
    }
  }

  return params;
}

function getRawBody(request: Request) {
  const rawBody = (request as Request & { rawBody?: Buffer }).rawBody;
  if (Buffer.isBuffer(rawBody)) return rawBody.toString("utf8");
  if (typeof rawBody === "string") return rawBody;
  if (request.body && typeof request.body === "object") {
    return JSON.stringify(request.body);
  }
  return "";
}

function requirePathParam(value: string | undefined, name: string) {
  const normalized = String(value || "").trim();
  if (!normalized) throw new HttpError(400, `${name} é obrigatório.`);
  return normalized;
}

@Controller("whatsapp")
export class WhatsAppController {
  constructor(
    @Inject(WHATSAPP_SERVICE)
    private readonly whatsappService: WhatsAppService,
    @Inject(AuthService)
    private readonly authService: AuthService,
    @Inject(RateLimitService)
    private readonly rateLimits: RateLimitService
  ) {}

  private cookieAuthorization(request: Request) {
    return `Bearer ${this.authService.getRequestSessionToken(request)}`;
  }

  private limitAgent(request: Request, account: string) {
    return this.rateLimits.assertWithinLimit(RATE_LIMIT_POLICIES.agent, {
      account,
      ip: getTrustedClientIp(request),
    });
  }

  private limitProvider(request: Request, provider: string) {
    return this.rateLimits.assertWithinLimit(RATE_LIMIT_POLICIES.provider, {
      provider,
      ip: getTrustedClientIp(request),
    });
  }

  @Post("connections/onboarding/session")
  @HttpCode(200)
  async startOnboardingSession(
    @Req() request: Request,
    @Body(new ZodValidationPipe(onboardingSessionBodySchema))
    body: OnboardingSessionBody
  ) {
    await this.authService.assertMutationRequest(request);
    return this.whatsappService.startOnboardingSession({
      authorizationHeader: this.cookieAuthorization(request),
      clinicId: body.clinicId,
      clinicName: body.clinicName ?? null,
    });
  }

  @Get("connections/status")
  getConnectionStatus(
    @Req() request: Request,
    @Query(new ZodValidationPipe(connectionStatusQuerySchema))
    query: ConnectionStatusQuery
  ) {
    return this.whatsappService.getConnectionStatus({
      authorizationHeader: this.cookieAuthorization(request),
      clinicId: query.clinicId,
    });
  }

  @Post("connections/onboarding/complete")
  @HttpCode(200)
  async completeOnboarding(
    @Req() request: Request,
    @Body(new ZodValidationPipe(completeOnboardingBodySchema))
    body: CompleteOnboardingBody
  ) {
    await this.authService.assertMutationRequest(request);
    return this.whatsappService.completeOnboarding({
      authorizationHeader: this.cookieAuthorization(request),
      ...body,
    });
  }

  @Get("meta/webhook")
  @Header("Content-Type", "text/plain; charset=utf-8")
  @SkipResponseEnvelope()
  verifyWebhookHandshake(@Query() query: Record<string, unknown>) {
    return this.whatsappService.verifyWebhookHandshake(toUrlSearchParams(query));
  }

  @Post("meta/webhook")
  @HttpCode(200)
  async ingestWebhook(@Req() request: Request) {
    await this.limitProvider(request, "meta");
    return this.whatsappService.ingestWebhook(
      getRawBody(request),
      extractSignatureHeader(request.headers)
    );
  }

  @Post("_drain")
  @HttpCode(200)
  async drainWebhookQueue(
    @Req() request: Request,
    @Query(new ZodValidationPipe(batchQuerySchema)) query: BatchQuery
  ) {
    await this.limitAgent(
      request,
      String(request.headers.authorization || "missing")
    );
    return this.whatsappService.drainWebhookQueue({
      authorizationHeader: request.headers.authorization,
      batchSize: query.batchSize ?? null,
    });
  }

  @Post("agent/_drain")
  @HttpCode(200)
  async drainConversationQueue(
    @Req() request: Request,
    @Query(new ZodValidationPipe(batchQuerySchema)) query: BatchQuery
  ) {
    await this.limitAgent(
      request,
      String(request.headers.authorization || "missing")
    );
    return this.whatsappService.drainConversationQueue({
      authorizationHeader: request.headers.authorization,
      batchSize: query.batchSize ?? null,
    });
  }

  @Post("messages/send")
  @HttpCode(200)
  async sendMessage(
    @Req() request: Request,
    @Body(new ZodValidationPipe(sendMessageBodySchema)) body: SendMessageBody
  ) {
    await this.authService.assertMutationRequest(request);
    const user = await this.authService.authenticateRequest(request);
    await this.limitAgent(request, user.id);
    return {
      message: await this.whatsappService.sendMessage({
        authorizationHeader: this.cookieAuthorization(request),
        ...body,
      }),
    };
  }
}
