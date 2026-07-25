import { Body, Controller, Inject, Post, Req } from "@nestjs/common";
import type { Request } from "express";
import { z } from "zod";
import { ZodValidationPipe } from "../../../common/validation/zod.pipe.js";
import { AuthService } from "../application/auth.service.js";

const resolveAuthBodySchema = z.object({
  clinicId: z.string().trim().nullable().optional(),
  requireManage: z.boolean().optional(),
});

type ResolveAuthBody = z.infer<typeof resolveAuthBodySchema>;

@Controller("team/internal/auth")
export class InternalAuthController {
  constructor(
    @Inject(AuthService)
    private readonly authService: AuthService
  ) {}

  @Post("resolve")
  resolve(
    @Req() request: Request,
    @Body(new ZodValidationPipe(resolveAuthBodySchema)) body: ResolveAuthBody
  ) {
    return this.authService.resolveClinicRequestAccess(
      request,
      body.clinicId ?? null,
      body.requireManage
    );
  }
}
