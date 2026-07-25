import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Req,
} from "@nestjs/common";
import type { Request } from "express";
import { z } from "zod";
import { ZodValidationPipe } from "../../../common/validation/zod.pipe.js";
import { HttpError } from "../../../errors.js";
import { AuthService } from "../../auth/application/auth.service.js";
import { TeamModuleService } from "../service.js";

const createMemberBodySchema = z.object({
  fullName: z.string().trim().min(1),
  email: z.string().trim().email(),
  accessLevel: z.enum(["doctor_admin", "doctor", "secretary"]).default("doctor"),
  areaId: z.string().trim().nullable().optional(),
  specialties: z.array(z.string().trim()).optional().default([]),
  licenseCode: z.string().trim().nullable().optional(),
});

const updateMemberBodySchema = z.object({
  fullName: z.string().trim().min(1),
  accessLevel: z
    .enum(["owner", "doctor_admin", "doctor", "secretary"])
    .optional(),
  areaId: z.string().trim().nullable().optional(),
  specialties: z.array(z.string().trim()).optional().default([]),
  licenseCode: z.string().trim().nullable().optional(),
});

const updatePlanBodySchema = z.object({
  planId: z.string().trim().min(1),
});

type CreateMemberBody = z.infer<typeof createMemberBodySchema>;
type UpdateMemberBody = z.infer<typeof updateMemberBodySchema>;
type UpdatePlanBody = z.infer<typeof updatePlanBodySchema>;

function requirePathParam(value: string | undefined, name: string) {
  const normalized = String(value || "").trim();
  if (!normalized) throw new HttpError(400, `${name} é obrigatório.`);
  return normalized;
}

@Controller("team/clinics/:clinicId")
export class TeamController {
  constructor(
    @Inject(AuthService)
    private readonly authService: AuthService,
    @Inject(TeamModuleService)
    private readonly teamService: TeamModuleService
  ) {}

  private async getUserId(request: Request) {
    const user = await this.authService.authenticateRequest(request);
    return user.id;
  }

  @Get("plans")
  async listPlans(@Req() request: Request, @Param("clinicId") clinicId: string) {
    return this.teamService.listPlans(
      requirePathParam(clinicId, "clinicId"),
      await this.getUserId(request)
    );
  }

  @Patch("plan")
  async updatePlan(
    @Req() request: Request,
    @Param("clinicId") clinicId: string,
    @Body(new ZodValidationPipe(updatePlanBodySchema)) body: UpdatePlanBody
  ) {
    await this.authService.assertMutationRequest(request);
    return this.teamService.updatePlan(
      requirePathParam(clinicId, "clinicId"),
      await this.getUserId(request),
      body.planId
    );
  }

  @Get("members")
  async listMembers(@Req() request: Request, @Param("clinicId") clinicId: string) {
    return this.teamService.listMembers(
      requirePathParam(clinicId, "clinicId"),
      await this.getUserId(request)
    );
  }

  @Post("members")
  async createMember(
    @Req() request: Request,
    @Param("clinicId") clinicId: string,
    @Body(new ZodValidationPipe(createMemberBodySchema)) body: CreateMemberBody
  ) {
    await this.authService.assertMutationRequest(request);
    const member = await this.teamService.createMember(
      requirePathParam(clinicId, "clinicId"),
      await this.getUserId(request),
      {
        fullName: body.fullName,
        email: body.email,
        accessLevel: body.accessLevel,
        areaId: body.areaId ?? null,
        specialties: body.specialties,
        licenseCode: body.licenseCode ?? null,
      }
    );

    return { member };
  }

  @Patch("members/:memberId")
  async updateMember(
    @Req() request: Request,
    @Param("clinicId") clinicId: string,
    @Param("memberId") memberId: string,
    @Body(new ZodValidationPipe(updateMemberBodySchema)) body: UpdateMemberBody
  ) {
    await this.authService.assertMutationRequest(request);
    const member = await this.teamService.updateMember(
      requirePathParam(clinicId, "clinicId"),
      requirePathParam(memberId, "memberId"),
      await this.getUserId(request),
      {
        fullName: body.fullName,
        accessLevel: body.accessLevel,
        areaId: body.areaId ?? null,
        specialties: body.specialties,
        licenseCode: body.licenseCode ?? null,
      }
    );

    return { member };
  }
}
