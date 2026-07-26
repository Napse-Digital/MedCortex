import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
  Req,
  Res,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { z } from "zod";
import { config } from "../../../config.js";
import { getTrustedClientIp } from "../../../common/security/client-ip.js";
import { invitationSchema } from "../../../common/validation/team-member.schemas.js";
import { ZodValidationPipe } from "../../../common/validation/zod.pipe.js";
import { RateLimitService } from "../../security/rate-limit.service.js";
import {
  RATE_LIMIT_POLICIES,
  type RateLimitPolicy,
} from "../../security/rate-limit.types.js";
import { AuthService } from "../application/auth.service.js";
import type { IssuedSession } from "../../identity-access/domain/identity-access.port.js";

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(8),
});
const signupSchema = loginSchema.extend({
  fullName: z.string().trim().min(2),
  whatsappE164: z.string().trim().nullable().optional(),
  termsAcceptedAt: z.string().datetime(),
});
const bootstrapSchema = loginSchema.extend({
  fullName: z.string().trim().min(2),
  clinicName: z.string().trim().min(2),
  termsAcceptedAt: z.string().datetime().nullable().optional(),
});
const tokenPasswordSchema = z.object({
  token: z.string().trim().min(20),
  password: z.string().min(8),
});
const resetRequestSchema = z.object({ email: z.string().trim().email() });

function cookieOptions() {
  return {
    httpOnly: true,
    secure: config.appEnvironment !== "local",
    sameSite: "lax" as const,
    path: "/",
    maxAge: config.sessionTtlHours * 60 * 60 * 1000,
  };
}

@Controller("auth")
export class AuthController {
  constructor(
    @Inject(AuthService)
    private readonly auth: AuthService,
    @Inject(RateLimitService)
    private readonly rateLimits: RateLimitService
  ) {}

  private limit(
    request: Request,
    policy: RateLimitPolicy,
    account: string
  ) {
    return this.rateLimits.assertWithinLimit(policy, {
      account,
      ip: getTrustedClientIp(request),
    });
  }

  private establish(response: Response, session: IssuedSession) {
    response.cookie(config.sessionCookieName, session.token, cookieOptions());
    response.cookie(config.csrfCookieName, session.csrfToken, {
      ...cookieOptions(),
      httpOnly: false,
    });
    return {
      user: session.user,
      memberships: session.memberships,
      expiresAt: session.expiresAt,
    };
  }

  @Post("signup")
  async signup(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Body(new ZodValidationPipe(signupSchema)) body: z.infer<typeof signupSchema>
  ) {
    const issued = await this.auth
      .port()
      .signup(body, request.headers["user-agent"], getTrustedClientIp(request));
    return this.establish(response, issued);
  }

  @Post("bootstrap")
  async bootstrap(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Body(new ZodValidationPipe(bootstrapSchema)) body: z.infer<typeof bootstrapSchema>
  ) {
    await this.limit(request, RATE_LIMIT_POLICIES.bootstrap, body.email);
    const bootstrapToken = String(request.headers["x-bootstrap-token"] || "").trim();
    const issued = await this.auth.port().bootstrapAdmin({
      bootstrapToken,
      ...body,
    });
    return this.establish(response, issued);
  }

  @Post("login")
  @HttpCode(200)
  async login(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Body(new ZodValidationPipe(loginSchema)) body: z.infer<typeof loginSchema>
  ) {
    await this.limit(request, RATE_LIMIT_POLICIES.login, body.email);
    const issued = await this.auth
      .port()
      .login(
        body.email,
        body.password,
        request.headers["user-agent"],
        getTrustedClientIp(request)
      );
    return this.establish(response, issued);
  }

  @Get("session")
  async session(@Req() request: Request) {
    return this.auth.port().getSession(this.auth.getRequestSessionToken(request));
  }

  @Post("logout")
  @HttpCode(204)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response
  ) {
    await this.auth.assertMutationRequest(request);
    await this.auth.port().logout(this.auth.getRequestSessionToken(request));
    response.clearCookie(config.sessionCookieName, cookieOptions());
    response.clearCookie(config.csrfCookieName, {
      ...cookieOptions(),
      httpOnly: false,
    });
  }

  @Post("invitations")
  async invite(
    @Req() request: Request,
    @Body(new ZodValidationPipe(invitationSchema)) body: z.infer<typeof invitationSchema>
  ) {
    await this.auth.assertMutationRequest(request);
    const user = await this.auth.authenticateRequest(request);
    await this.limit(request, RATE_LIMIT_POLICIES.invitation, user.id);
    const member = await this.auth.port().createClinicMember(body.clinicId, user.id, {
      fullName: body.fullName,
      email: body.email,
      accessLevel: body.accessLevel,
      areaId: body.areaId ?? null,
      specialties: body.specialties,
      licenseCode: body.licenseCode ?? null,
    });
    return { member };
  }

  @Post("invitations/accept")
  @HttpCode(204)
  async acceptInvitation(
    @Req() request: Request,
    @Body(new ZodValidationPipe(tokenPasswordSchema)) body: z.infer<typeof tokenPasswordSchema>
  ) {
    await this.limit(request, RATE_LIMIT_POLICIES.invitation, body.token);
    return this.auth.port().acceptInvitation(body.token, body.password);
  }

  @Post("password-reset/request")
  @HttpCode(202)
  async requestReset(
    @Req() request: Request,
    @Body(new ZodValidationPipe(resetRequestSchema)) body: z.infer<typeof resetRequestSchema>
  ) {
    await this.limit(request, RATE_LIMIT_POLICIES.recovery, body.email);
    return this.auth.port().requestPasswordReset(body.email);
  }

  @Post("password-reset/confirm")
  @HttpCode(204)
  async resetPassword(
    @Req() request: Request,
    @Body(new ZodValidationPipe(tokenPasswordSchema)) body: z.infer<typeof tokenPasswordSchema>
  ) {
    await this.limit(request, RATE_LIMIT_POLICIES.recovery, body.token);
    return this.auth.port().resetPassword(body.token, body.password);
  }

  @Post("sessions/:id/revoke")
  @HttpCode(204)
  async revoke(@Req() request: Request, @Param("id") sessionId: string) {
    await this.auth.assertMutationRequest(request);
    const user = await this.auth.authenticateRequest(request);
    return this.auth.port().revokeSession(sessionId, user.id);
  }
}
