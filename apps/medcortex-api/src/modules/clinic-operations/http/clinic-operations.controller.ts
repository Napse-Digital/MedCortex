import { Body, Controller, Delete, Get, Inject, Param, Patch, Post, Req } from "@nestjs/common";
import type { Request } from "express";
import { z } from "zod";
import { ZodValidationPipe } from "../../../common/validation/zod.pipe.js";
import { AuthService } from "../../auth/application/auth.service.js";
import { CLINIC_OPERATIONS_PORT, type ClinicOperationsPort } from "../domain/clinic-operations.port.js";

const clinicDraftSchema = z.object({
  name: z.string().trim().min(2),
  phone: z.string().trim().nullable().optional(),
  desiredPlan: z.string().trim().min(1).nullable().optional(),
});
const patchSchema = z.record(z.string(), z.unknown());
const serviceSchema = z
  .object({
    name: z.string().trim().min(1),
    mode: z.string().trim().optional(),
    duration_minutes: z.number().int().positive(),
    price_brl: z.number().nonnegative().nullable(),
  })
  .passthrough();
const patientSchema = z
  .object({
    full_name: z.string().trim().min(2),
  })
  .passthrough();
const appointmentSchema = z
  .object({
    starts_at: z.string().datetime(),
    ends_at: z.string().datetime().nullable(),
  })
  .passthrough();

@Controller("clinics")
export class ClinicOperationsController {
  constructor(
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(CLINIC_OPERATIONS_PORT) private readonly clinics: ClinicOperationsPort
  ) {}

  private async access(request: Request, clinicId: string, mutate = false, requireManage = false) {
    if (mutate) await this.auth.assertMutationRequest(request);
    await this.auth.resolveClinicRequestAccess(request, clinicId, requireManage);
  }
  @Get()
  async list(@Req() request: Request) {
    const user = await this.auth.authenticateRequest(request);
    return this.clinics.listClinicsForUser(user.id);
  }
  @Post()
  async create(
    @Req() request: Request,
    @Body(new ZodValidationPipe(clinicDraftSchema)) body: z.infer<typeof clinicDraftSchema>
  ) {
    await this.auth.assertMutationRequest(request);
    const user = await this.auth.authenticateRequest(request);
    return this.clinics.createClinicDraft(user.id, {
      name: body.name,
      phone: body.phone ?? null,
      desiredPlan: body.desiredPlan ?? null,
    });
  }
  @Get(":clinicId")
  async get(@Req() request: Request, @Param("clinicId") clinicId: string) {
    await this.access(request, clinicId);
    return this.clinics.getClinic(clinicId);
  }
  @Patch(":clinicId")
  async update(@Req() request: Request, @Param("clinicId") clinicId: string, @Body(new ZodValidationPipe(patchSchema)) body: Record<string, unknown>) {
    await this.access(request, clinicId, true, true);
    return this.clinics.updateClinic(clinicId, body);
  }
  @Get(":clinicId/services")
  async services(@Req() request: Request, @Param("clinicId") clinicId: string) { await this.access(request, clinicId); return this.clinics.listServices(clinicId); }
  @Post(":clinicId/services")
  async createService(@Req() request: Request, @Param("clinicId") clinicId: string, @Body(new ZodValidationPipe(serviceSchema)) body: Record<string, unknown>) { await this.access(request, clinicId, true, true); return this.clinics.createService(clinicId, body); }
  @Patch(":clinicId/services/:id")
  async updateService(@Req() request: Request, @Param("clinicId") clinicId: string, @Param("id") id: string, @Body(new ZodValidationPipe(patchSchema)) body: Record<string, unknown>) { await this.access(request, clinicId, true, true); return this.clinics.updateService(clinicId, id, body); }
  @Delete(":clinicId/services/:id")
  async deleteService(@Req() request: Request, @Param("clinicId") clinicId: string, @Param("id") id: string) { await this.access(request, clinicId, true, true); await this.clinics.deleteService(clinicId, id); return { deleted: true }; }
  @Get(":clinicId/patients")
  async patients(@Req() request: Request, @Param("clinicId") clinicId: string) { await this.access(request, clinicId); return this.clinics.listPatients(clinicId); }
  @Post(":clinicId/patients")
  async createPatient(@Req() request: Request, @Param("clinicId") clinicId: string, @Body(new ZodValidationPipe(patientSchema)) body: Record<string, unknown>) { await this.access(request, clinicId, true); return this.clinics.createPatient(clinicId, body); }
  @Patch(":clinicId/patients/:id")
  async updatePatient(@Req() request: Request, @Param("clinicId") clinicId: string, @Param("id") id: string, @Body(new ZodValidationPipe(patchSchema)) body: Record<string, unknown>) { await this.access(request, clinicId, true); return this.clinics.updatePatient(clinicId, id, body); }
  @Delete(":clinicId/patients/:id")
  async deletePatient(@Req() request: Request, @Param("clinicId") clinicId: string, @Param("id") id: string) { await this.access(request, clinicId, true); await this.clinics.deletePatient(clinicId, id); return { deleted: true }; }
  @Get(":clinicId/appointments")
  async appointments(@Req() request: Request, @Param("clinicId") clinicId: string) { await this.access(request, clinicId); return this.clinics.listAppointments(clinicId); }
  @Post(":clinicId/appointments")
  async createAppointment(@Req() request: Request, @Param("clinicId") clinicId: string, @Body(new ZodValidationPipe(appointmentSchema)) body: Record<string, unknown>) { await this.access(request, clinicId, true); return this.clinics.createAppointment(clinicId, body); }
  @Patch(":clinicId/appointments/:id")
  async updateAppointment(@Req() request: Request, @Param("clinicId") clinicId: string, @Param("id") id: string, @Body(new ZodValidationPipe(patchSchema)) body: Record<string, unknown>) { await this.access(request, clinicId, true); return this.clinics.updateAppointment(clinicId, id, body); }
  @Delete(":clinicId/appointments/:id")
  async deleteAppointment(@Req() request: Request, @Param("clinicId") clinicId: string, @Param("id") id: string) { await this.access(request, clinicId, true); await this.clinics.deleteAppointment(clinicId, id); return { deleted: true }; }
  @Get(":clinicId/notifications")
  async notifications(@Req() request: Request, @Param("clinicId") clinicId: string) { await this.access(request, clinicId); return this.clinics.listNotifications(clinicId); }
}
