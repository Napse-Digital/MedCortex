import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from "@nestjs/common";
import type { Request } from "express";
import { z } from "zod";
import { ZodValidationPipe } from "../../../common/validation/zod.pipe.js";
import { HttpError } from "../../../errors.js";
import { AuthService } from "../../auth/application/auth.service.js";
import { BillingModuleService } from "../application/billing.service.js";

const paginationNumber = z.preprocess(value => {
  if (value === undefined || value === null || value === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : value;
}, z.number().int().nonnegative().optional());

const customerSchema = z.object({
  name: z.string().trim().min(1),
  holderName: z.string().trim().min(1),
  email: z.string().trim().email(),
  phone: z.string().trim().min(8),
  taxId: z.string().trim().min(11),
  postalCode: z.string().trim().min(8),
  addressNumber: z.string().trim().min(1),
  addressComplement: z.string().trim().nullable().optional(),
});

const creditCardSchema = z.object({
  holderName: z.string().trim().min(1),
  number: z.string().trim().min(13),
  expiryMonth: z.string().trim().min(2),
  expiryYear: z.string().trim().min(4),
  ccv: z.string().trim().min(3),
});

const paymentMethodSchema = z.object({
  kind: z.literal("credit_card"),
  card: creditCardSchema,
});

const createSubscriptionBodySchema = z.object({
  planId: z.string().trim().min(1),
  customer: customerSchema,
  paymentMethod: paymentMethodSchema,
});

const updatePaymentMethodBodySchema = z.object({
  customer: customerSchema,
  paymentMethod: paymentMethodSchema,
});

const listPaymentsQuerySchema = z.object({
  status: z.string().trim().optional(),
  limit: paginationNumber,
  offset: paginationNumber,
});

const updatePaymentBodySchema = z.object({
  billingType: z.enum(["BOLETO", "CREDIT_CARD", "PIX"]),
  dueDate: z.string().trim().nullable().optional(),
});

type CreateSubscriptionBody = z.infer<typeof createSubscriptionBodySchema>;
type UpdatePaymentMethodBody = z.infer<typeof updatePaymentMethodBodySchema>;
type ListPaymentsQuery = z.infer<typeof listPaymentsQuerySchema>;
type UpdatePaymentBody = z.infer<typeof updatePaymentBodySchema>;

function requirePathParam(value: string | undefined, name: string) {
  const normalized = String(value || "").trim();
  if (!normalized) throw new HttpError(400, `${name} é obrigatório.`);
  return normalized;
}

function getRemoteIp(request: Request) {
  const forwardedFor = request.headers["x-forwarded-for"];
  const cloudflare = request.headers["cf-connecting-ip"];
  const realIp = request.headers["x-real-ip"];

  const candidate = Array.isArray(forwardedFor)
    ? forwardedFor[0]
    : forwardedFor || cloudflare || realIp || request.ip || request.socket.remoteAddress;

  const normalized = String(candidate || "")
    .split(",")[0]
    .trim();

  if (!normalized) {
    throw new HttpError(400, "Não foi possível identificar o IP do cliente.");
  }

  return normalized;
}

@Controller("team/billing")
export class BillingController {
  constructor(
    @Inject(AuthService)
    private readonly authService: AuthService,
    @Inject(BillingModuleService)
    private readonly billingService: BillingModuleService
  ) {}

  private async resolveUser(
    request: Request,
    clinicId: string,
    requireManage = false
  ) {
    const access = await this.authService.resolveClinicRequestAccess(
      request,
      clinicId,
      requireManage
    );

    return access.userId;
  }

  @Post("clinics/:clinicId/subscriptions")
  async createSubscription(
    @Req() request: Request,
    @Param("clinicId") clinicId: string,
    @Body(new ZodValidationPipe(createSubscriptionBodySchema))
    body: CreateSubscriptionBody
  ) {
    await this.authService.assertMutationRequest(request);
    const normalizedClinicId = requirePathParam(clinicId, "clinicId");
    const userId = await this.resolveUser(request, normalizedClinicId, true);

    return this.billingService.startClinicSubscription(
      normalizedClinicId,
      userId,
      {
        ...body,
        remoteIp: getRemoteIp(request),
      }
    );
  }

  @Put("clinics/:clinicId/subscriptions/:subscriptionId/payment-method")
  async updateSubscriptionPaymentMethod(
    @Req() request: Request,
    @Param("clinicId") clinicId: string,
    @Param("subscriptionId") subscriptionId: string,
    @Body(new ZodValidationPipe(updatePaymentMethodBodySchema))
    body: UpdatePaymentMethodBody
  ) {
    await this.authService.assertMutationRequest(request);
    const normalizedClinicId = requirePathParam(clinicId, "clinicId");
    const normalizedSubscriptionId = requirePathParam(
      subscriptionId,
      "subscriptionId"
    );
    const userId = await this.resolveUser(request, normalizedClinicId, true);

    return this.billingService.updateSubscriptionPaymentMethod(
      normalizedClinicId,
      normalizedSubscriptionId,
      userId,
      {
        ...body,
        remoteIp: getRemoteIp(request),
      }
    );
  }

  @Post("clinics/:clinicId/subscriptions/:subscriptionId/cancel-renewal")
  async cancelRenewal(
    @Req() request: Request,
    @Param("clinicId") clinicId: string,
    @Param("subscriptionId") subscriptionId: string
  ) {
    await this.authService.assertMutationRequest(request);
    const normalizedClinicId = requirePathParam(clinicId, "clinicId");
    const normalizedSubscriptionId = requirePathParam(
      subscriptionId,
      "subscriptionId"
    );
    const userId = await this.resolveUser(request, normalizedClinicId, true);

    return this.billingService.cancelSubscriptionRenewal(
      normalizedClinicId,
      normalizedSubscriptionId,
      userId
    );
  }

  @Get("clinics/:clinicId/subscription")
  async getSubscription(
    @Req() request: Request,
    @Param("clinicId") clinicId: string
  ) {
    await this.authService.assertMutationRequest(request);
    const normalizedClinicId = requirePathParam(clinicId, "clinicId");
    const userId = await this.resolveUser(request, normalizedClinicId, false);

    return this.billingService.getClinicSubscription(normalizedClinicId, userId);
  }

  @Get("clinics/:clinicId/payments")
  async listPayments(
    @Req() request: Request,
    @Param("clinicId") clinicId: string,
    @Query(new ZodValidationPipe(listPaymentsQuerySchema))
    query: ListPaymentsQuery
  ) {
    const normalizedClinicId = requirePathParam(clinicId, "clinicId");
    const userId = await this.resolveUser(request, normalizedClinicId, false);

    return this.billingService.getClinicPayments(normalizedClinicId, userId, query);
  }

  @Get("clinics/:clinicId/payments/:paymentId/billing-artifacts")
  async getPaymentArtifacts(
    @Req() request: Request,
    @Param("clinicId") clinicId: string,
    @Param("paymentId") paymentId: string
  ) {
    const normalizedClinicId = requirePathParam(clinicId, "clinicId");
    const normalizedPaymentId = requirePathParam(paymentId, "paymentId");
    const userId = await this.resolveUser(request, normalizedClinicId, false);

    return this.billingService.getClinicPaymentArtifacts(
      normalizedClinicId,
      userId,
      normalizedPaymentId
    );
  }

  @Patch("clinics/:clinicId/payments/:paymentId")
  async updatePayment(
    @Req() request: Request,
    @Param("clinicId") clinicId: string,
    @Param("paymentId") paymentId: string,
    @Body(new ZodValidationPipe(updatePaymentBodySchema))
    body: UpdatePaymentBody
  ) {
    const normalizedClinicId = requirePathParam(clinicId, "clinicId");
    const normalizedPaymentId = requirePathParam(paymentId, "paymentId");
    const userId = await this.resolveUser(request, normalizedClinicId, true);

    return this.billingService.updateClinicPayment(
      normalizedClinicId,
      userId,
      normalizedPaymentId,
      body
    );
  }
}
