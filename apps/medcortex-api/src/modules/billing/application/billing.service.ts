import { Inject, Injectable } from "@nestjs/common";
import type { CortexEvent } from "../../events/cortex-event.js";
import { createCortexEvent } from "../../events/cortex-event.js";
import { config } from "../../../config.js";
import { HttpError } from "../../../errors.js";
import { BILLING_PORT, type BillingPort } from "../domain/billing.port.js";
import {
  BILLING_GATEWAY,
  type BillingGatewayPort,
  type BillingPaymentArtifacts,
  type ProviderPayment,
} from "../domain/billing-gateway.port.js";
import type {
  BillingCustomer,
  BillingEvent,
  BillingInvoice,
  BillingInvoiceStatus,
  BillingPaymentMethodSummary,
  BillingSubscription,
  BillingSubscriptionStatus,
  BillingType,
  ClinicEntitlements,
} from "../domain/billing.types.js";
import { QueueService } from "../../queues/queue.service.js";

const BILLING_PROVIDER = "asaas" as const;
const TRIAL_DAYS = 14;

type StartClinicSubscriptionRequest = {
  planId: string;
  customer: {
    name: string;
    holderName: string;
    email: string;
    phone: string;
    taxId: string;
    postalCode: string;
    addressNumber: string;
    addressComplement?: string | null;
  };
  paymentMethod: {
    kind: "credit_card";
    card: {
      holderName: string;
      number: string;
      expiryMonth: string;
      expiryYear: string;
      ccv: string;
    };
  };
  remoteIp: string;
};

type UpdateSubscriptionPaymentMethodRequest = {
  customer: {
    name: string;
    holderName: string;
    email: string;
    phone: string;
    taxId: string;
    postalCode: string;
    addressNumber: string;
    addressComplement?: string | null;
  };
  paymentMethod: {
    kind: "credit_card";
    card: {
      holderName: string;
      number: string;
      expiryMonth: string;
      expiryYear: string;
      ccv: string;
    };
  };
  remoteIp: string;
};

type UpdateClinicPaymentRequest = {
  billingType: BillingType;
  dueDate?: string | null;
};

type GetClinicPaymentsInput = {
  status?: string | null;
  limit?: number;
  offset?: number;
};

type IngestProviderWebhookInput = {
  provider: "asaas";
  rawBody: string;
  headers: Record<string, string | string[] | undefined>;
  requestId: string;
};

type TrialSummary = {
  startsAt: string | null;
  endsAt: string | null;
  nextChargeAt: string | null;
  status: "eligible" | "trialing" | "ended" | "not_applicable";
};

type BillingStateResponse = {
  subscription: BillingSubscription | null;
  entitlements: ClinicEntitlements | null;
  customer: BillingCustomer | null;
  paymentMethodSummary: BillingPaymentMethodSummary | null;
  trial: TrialSummary;
};

function normalizeText(value: unknown) {
  const next = String(value || "").trim();
  return next || null;
}

function normalizeDigits(value: unknown) {
  return String(value || "").replace(/\D+/g, "");
}

function normalizePlanKey(value: string | null | undefined) {
  const normalized = String(value || "").trim().toLowerCase();
  if (normalized === "essential") return "essencial";
  return normalized;
}

function isUuid(value: string | null | undefined) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(value || "").trim()
  );
}

function isFutureDate(value: string | null | undefined) {
  if (!value) return false;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;
  return date.getTime() > Date.now();
}

function addDays(date: Date, amount: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

function toDateOnly(date: Date) {
  const year = date.getUTCFullYear();
  const month = `${date.getUTCMonth() + 1}`.padStart(2, "0");
  const day = `${date.getUTCDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function clampPaginationValue(value: number | undefined, fallback: number, max: number) {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(max, Math.trunc(value as number)));
}

function buildPaymentMethodSummary(
  subscription: BillingSubscription | null
): BillingPaymentMethodSummary | null {
  if (!subscription) return null;
  if (
    !subscription.paymentMethodType &&
    !subscription.cardBrand &&
    !subscription.cardLast4
  ) {
    return null;
  }

  return {
    type: subscription.paymentMethodType || "unknown",
    cardBrand: subscription.cardBrand,
    cardLast4: subscription.cardLast4,
    updatedAt: subscription.paymentMethodUpdatedAt,
  };
}

function buildTrialSummary(subscription: BillingSubscription | null): TrialSummary {
  if (!subscription) {
    return {
      startsAt: null,
      endsAt: null,
      nextChargeAt: null,
      status: "eligible",
    };
  }

  if (subscription.status === "trialing" || isFutureDate(subscription.trialEndsAt)) {
    return {
      startsAt: subscription.trialStartedAt,
      endsAt: subscription.trialEndsAt,
      nextChargeAt: subscription.nextDueDate,
      status: "trialing",
    };
  }

  if (subscription.trialEndsAt) {
    return {
      startsAt: subscription.trialStartedAt,
      endsAt: subscription.trialEndsAt,
      nextChargeAt: subscription.nextDueDate,
      status: "ended",
    };
  }

  return {
    startsAt: null,
    endsAt: null,
    nextChargeAt: subscription.nextDueDate,
    status: "not_applicable",
  };
}

function invoiceStatusFromAsaasPaymentStatus(
  status: string | null | undefined,
  deleted = false
): BillingInvoiceStatus {
  if (deleted) return "canceled";

  const normalized = String(status || "").trim().toUpperCase();
  if (
    normalized === "RECEIVED" ||
    normalized === "CONFIRMED" ||
    normalized === "RECEIVED_IN_CASH"
  ) {
    return "paid";
  }
  if (normalized === "OVERDUE" || normalized === "DUNNING_REQUESTED") {
    return "overdue";
  }
  if (
    normalized === "REFUNDED" ||
    normalized === "REFUND_REQUESTED" ||
    normalized === "REFUND_IN_PROGRESS"
  ) {
    return "refunded";
  }
  if (
    normalized === "CHARGEBACK_REQUESTED" ||
    normalized === "CHARGEBACK_DISPUTE" ||
    normalized === "AWAITING_CHARGEBACK_REVERSAL" ||
    normalized === "AWAITING_RISK_ANALYSIS"
  ) {
    return "in_review";
  }
  return "pending";
}

function sanitizeCardInput(input: StartClinicSubscriptionRequest["paymentMethod"]["card"]) {
  return {
    holderName: normalizeText(input.holderName),
    number: normalizeDigits(input.number),
    expiryMonth: normalizeDigits(input.expiryMonth),
    expiryYear: normalizeDigits(input.expiryYear),
    ccv: normalizeDigits(input.ccv),
  };
}

function buildInvoicePayload(
  payment: ProviderPayment,
  subscription: BillingSubscription
) {
  return {
    clinicId: subscription.clinicId,
    subscriptionId: subscription.id,
    provider: subscription.provider,
    providerInvoiceId: payment.providerInvoiceId,
    providerSubscriptionId:
      payment.providerSubscriptionId || subscription.providerSubscriptionId,
    status: payment.status,
    billingType: payment.billingType,
    amountBrl: payment.amountBrl,
    dueDate: payment.dueDate,
    originalDueDate: payment.originalDueDate,
    paidAt: payment.paidAt,
    invoiceUrl: payment.invoiceUrl,
    bankSlipUrl: payment.bankSlipUrl,
    transactionReceiptUrl: payment.transactionReceiptUrl,
    pixPayload: payment.pixPayload,
    pixEncodedImage: payment.pixEncodedImage,
  };
}

@Injectable()
export class BillingModuleService {
  constructor(
    @Inject(BILLING_PORT)
    private readonly repository: BillingPort,
    @Inject(QueueService)
    private readonly queues: QueueService,
    @Inject(BILLING_GATEWAY)
    private readonly billingGateway: BillingGatewayPort
  ) {}

  async getClinicSubscription(_clinicId: string, _userId: string) {
    return this.buildBillingState(_clinicId);
  }

  async startClinicSubscription(
    clinicId: string,
    _userId: string,
    input: StartClinicSubscriptionRequest
  ) {
    const profile = await this.repository.getClinicBillingProfile(clinicId);
    const plan = await this.repository.getPlanByIdOrKey(input.planId);
    const planKey = normalizePlanKey(plan.name);
    const currentSubscription =
      await this.repository.getLatestSubscriptionForClinic(clinicId);

    await this.repository.updateClinicDesiredPlan(clinicId, plan.name);

    if (
      currentSubscription &&
      (currentSubscription.status === "trialing" ||
        currentSubscription.status === "active") &&
      currentSubscription.providerSubscriptionId
    ) {
      return this.buildBillingState(clinicId);
    }

    const customer = this.validateCustomerInput(input.customer, profile.name);
    const card = this.validateCardInput(input.paymentMethod.card);
    const remoteIp = normalizeText(input.remoteIp);
    if (!remoteIp) {
      throw new HttpError(400, "Não foi possível identificar o IP do cliente.");
    }

    const now = new Date();
    const trialEndsAt = addDays(now, TRIAL_DAYS);
    const ensuredCustomer = await this.billingGateway.ensureCustomer({
      clinicId,
      externalReference: clinicId,
      name: customer.name,
      holderName: customer.holderName,
      email: customer.email,
      phone: customer.phone,
      taxId: customer.taxId,
      postalCode: customer.postalCode,
      addressNumber: customer.addressNumber,
      addressComplement: customer.addressComplement,
    });

    await this.repository.upsertBillingCustomer({
      clinicId,
      provider: BILLING_PROVIDER,
      providerCustomerId: ensuredCustomer.providerCustomerId,
      externalReference: clinicId,
      name: customer.name,
      holderName: customer.holderName,
      email: customer.email,
      phone: customer.phone,
      taxId: customer.taxId,
      postalCode: customer.postalCode,
      addressNumber: customer.addressNumber,
      addressComplement: customer.addressComplement,
    });

    const started = await this.billingGateway.startClinicSubscription({
      clinicId,
      providerCustomerId: ensuredCustomer.providerCustomerId,
      externalReference: clinicId,
      planId: plan.id,
      planKey,
      amountBrl: Number(plan.price_brl || 0),
      billingType: "CREDIT_CARD",
      cycle: "MONTHLY",
      nextDueDate: toDateOnly(trialEndsAt),
      description: `MedCortex - Plano ${plan.name}`,
      customer,
      paymentMethod: {
        kind: "credit_card",
        card: {
          holderName: card.holderName || customer.holderName,
          number: card.number,
          expiryMonth: card.expiryMonth,
          expiryYear: card.expiryYear,
          ccv: card.ccv,
        },
        holder: {
          name: customer.holderName,
          email: customer.email,
          taxId: customer.taxId,
          postalCode: customer.postalCode,
          addressNumber: customer.addressNumber,
          addressComplement: customer.addressComplement,
          phone: customer.phone,
          mobilePhone: customer.phone,
        },
      },
      remoteIp,
    });

    const subscription = await this.repository.upsertSubscription({
      clinicId,
      provider: BILLING_PROVIDER,
      providerCustomerId: started.providerCustomerId,
      providerSubscriptionId: started.providerSubscriptionId,
      providerCheckoutSessionId: started.providerCheckoutSessionId ?? null,
      planId: plan.id,
      desiredPlanKey: planKey,
      status: "trialing",
      billingType: started.billingType,
      cycle: started.cycle,
      amountBrl: Number(plan.price_brl || 0),
      nextDueDate: started.nextDueDate || toDateOnly(trialEndsAt),
      currentPeriodStart: now.toISOString(),
      currentPeriodEnd: trialEndsAt.toISOString(),
      trialStartedAt: now.toISOString(),
      trialEndsAt: trialEndsAt.toISOString(),
      paymentMethodType: started.paymentMethodType,
      cardBrand: started.cardBrand,
      cardLast4: started.cardLast4,
      paymentMethodUpdatedAt: now.toISOString(),
      providerStatus: started.providerStatus,
    });

    await this.syncPaymentsFromProvider(subscription);
    await this.repository.upsertClinicEntitlements({
      clinicId,
      planKey,
      subscriptionId: subscription.id,
      status: "trialing",
      maxDoctors:
        typeof plan.max_doctors === "number" ? plan.max_doctors : 0,
      maxSecretaries:
        typeof plan.max_secretaries === "number" ? plan.max_secretaries : 0,
      maxPatients:
        typeof plan.max_patients === "number" ? plan.max_patients : 0,
    });

    return this.buildBillingState(clinicId);
  }

  async updateSubscriptionPaymentMethod(
    clinicId: string,
    subscriptionId: string,
    _userId: string,
    input: UpdateSubscriptionPaymentMethodRequest
  ) {
    const [subscription, existingCustomer] = await Promise.all([
      this.repository.getSubscriptionById(clinicId, subscriptionId),
      this.repository.getBillingCustomer(clinicId, BILLING_PROVIDER),
    ]);

    if (!subscription) {
      throw new HttpError(404, "Assinatura não encontrada.");
    }
    if (!subscription.providerSubscriptionId || !subscription.providerCustomerId) {
      throw new HttpError(
        409,
        "A assinatura ainda não tem vínculo operacional com o gateway."
      );
    }

    const customer = this.validateCustomerInput(
      input.customer,
      existingCustomer?.name || "MedCortex"
    );
    const card = this.validateCardInput(input.paymentMethod.card);
    const remoteIp = normalizeText(input.remoteIp);
    if (!remoteIp) {
      throw new HttpError(400, "Não foi possível identificar o IP do cliente.");
    }

    const updated = await this.billingGateway.updateSubscriptionPaymentMethod({
      providerCustomerId: subscription.providerCustomerId,
      providerSubscriptionId: subscription.providerSubscriptionId,
      customer,
      paymentMethod: {
        kind: "credit_card",
        card: {
          holderName: card.holderName || customer.holderName,
          number: card.number,
          expiryMonth: card.expiryMonth,
          expiryYear: card.expiryYear,
          ccv: card.ccv,
        },
        holder: {
          name: customer.holderName,
          email: customer.email,
          taxId: customer.taxId,
          postalCode: customer.postalCode,
          addressNumber: customer.addressNumber,
          addressComplement: customer.addressComplement,
          phone: customer.phone,
          mobilePhone: customer.phone,
        },
      },
      remoteIp,
    });

    await this.repository.upsertBillingCustomer({
      clinicId,
      provider: BILLING_PROVIDER,
      providerCustomerId: subscription.providerCustomerId,
      externalReference: existingCustomer?.externalReference || clinicId,
      name: customer.name,
      holderName: customer.holderName,
      email: customer.email,
      phone: customer.phone,
      taxId: customer.taxId,
      postalCode: customer.postalCode,
      addressNumber: customer.addressNumber,
      addressComplement: customer.addressComplement,
    });

    await this.repository.upsertSubscription({
      clinicId,
      provider: subscription.provider,
      providerCustomerId: subscription.providerCustomerId,
      providerSubscriptionId: subscription.providerSubscriptionId,
      providerCheckoutSessionId: subscription.providerCheckoutSessionId,
      planId: subscription.planId,
      desiredPlanKey: subscription.desiredPlanKey,
      status: this.resolveSubscriptionStatusFromSignal(subscription, updated.normalizedStatus),
      billingType: subscription.billingType,
      cycle: subscription.cycle,
      amountBrl: subscription.amountBrl,
      nextDueDate: subscription.nextDueDate,
      currentPeriodStart: subscription.currentPeriodStart,
      currentPeriodEnd: subscription.currentPeriodEnd,
      trialStartedAt: subscription.trialStartedAt,
      trialEndsAt: subscription.trialEndsAt,
      cancelledAt: subscription.cancelledAt,
      cancelAtCycleEnd: subscription.cancelAtCycleEnd,
      cancelRenewalRequestedAt: subscription.cancelRenewalRequestedAt,
      paymentMethodType: updated.paymentMethodType,
      cardBrand: updated.cardBrand,
      cardLast4: updated.cardLast4,
      paymentMethodUpdatedAt: new Date().toISOString(),
      providerStatus: updated.providerStatus || subscription.providerStatus,
    });

    await this.syncPaymentsFromProvider({
      ...subscription,
      paymentMethodType: updated.paymentMethodType,
      cardBrand: updated.cardBrand,
      cardLast4: updated.cardLast4,
    });

    return this.buildBillingState(clinicId);
  }

  async cancelSubscriptionRenewal(
    clinicId: string,
    subscriptionId: string,
    _userId: string
  ) {
    const subscription = await this.repository.getSubscriptionById(
      clinicId,
      subscriptionId
    );

    if (!subscription) {
      throw new HttpError(404, "Assinatura não encontrada.");
    }
    if (!subscription.providerSubscriptionId) {
      throw new HttpError(409, "Assinatura sem id operacional no gateway.");
    }

    await this.billingGateway.cancelSubscriptionRenewal({
      providerSubscriptionId: subscription.providerSubscriptionId,
    });
    await this.repository.markCancelRenewalRequested(
      subscription.id,
      new Date().toISOString()
    );

    return this.buildBillingState(clinicId);
  }

  async getClinicPayments(
    clinicId: string,
    _userId: string,
    input: GetClinicPaymentsInput
  ) {
    const subscription = await this.repository.getLatestSubscriptionForClinic(
      clinicId
    );

    if (!subscription?.providerSubscriptionId) {
      return { payments: [] as BillingInvoice[] };
    }

    const providerPayments = await this.billingGateway.listSubscriptionPayments({
      providerSubscriptionId: subscription.providerSubscriptionId,
      status: normalizeText(input.status),
      offset: clampPaginationValue(input.offset, 0, 10_000),
      limit: clampPaginationValue(input.limit, 20, 100),
    });

    for (const payment of providerPayments) {
      await this.repository.upsertInvoice(buildInvoicePayload(payment, subscription));
    }

    let payments = await this.repository.listInvoicesBySubscription(subscription.id);
    const requestedStatus = normalizeText(input.status)?.toLowerCase() || null;
    if (requestedStatus) {
      payments = payments.filter(
        payment => String(payment.status || "").trim().toLowerCase() === requestedStatus
      );
    }

    const offset = clampPaginationValue(input.offset, 0, 10_000);
    const limit = clampPaginationValue(input.limit, 20, 100);

    return {
      payments: payments.slice(offset, offset + limit),
    };
  }

  async getClinicPaymentArtifacts(
    clinicId: string,
    _userId: string,
    paymentId: string
  ) {
    const invoice = await this.repository.getInvoiceById(clinicId, paymentId);
    if (!invoice) {
      throw new HttpError(404, "Cobrança não encontrada.");
    }

    const artifacts = await this.billingGateway.getPaymentArtifacts(
      invoice.providerInvoiceId
    );
    const updated = await this.repository.upsertInvoice({
      clinicId: invoice.clinicId,
      subscriptionId: invoice.subscriptionId,
      provider: invoice.provider,
      providerInvoiceId: invoice.providerInvoiceId,
      providerSubscriptionId: invoice.providerSubscriptionId,
      status: invoice.status,
      billingType: invoice.billingType,
      amountBrl: invoice.amountBrl,
      dueDate: invoice.dueDate,
      originalDueDate: invoice.originalDueDate,
      paidAt: invoice.paidAt,
      invoiceUrl: artifacts.invoiceUrl || invoice.invoiceUrl,
      bankSlipUrl: artifacts.bankSlipUrl || invoice.bankSlipUrl,
      transactionReceiptUrl:
        artifacts.transactionReceiptUrl || invoice.transactionReceiptUrl,
      pixPayload: artifacts.pix?.payload || invoice.pixPayload,
      pixEncodedImage: artifacts.pix?.encodedImage || invoice.pixEncodedImage,
    });

    return {
      payment: updated,
      artifacts,
    };
  }

  async updateClinicPayment(
    clinicId: string,
    _userId: string,
    paymentId: string,
    input: UpdateClinicPaymentRequest
  ) {
    const invoice = await this.repository.getInvoiceById(clinicId, paymentId);
    if (!invoice) {
      throw new HttpError(404, "Cobrança não encontrada.");
    }
    if (invoice.status !== "pending" && invoice.status !== "overdue") {
      throw new HttpError(
        409,
        "Apenas cobranças pendentes ou vencidas podem ser alteradas."
      );
    }

    const updatedPayment = await this.billingGateway.updatePayment({
      providerInvoiceId: invoice.providerInvoiceId,
      billingType: input.billingType,
      dueDate: normalizeText(input.dueDate),
    });

    let artifacts: BillingPaymentArtifacts | null = null;
    try {
      artifacts = await this.billingGateway.getPaymentArtifacts(
        invoice.providerInvoiceId
      );
    } catch {
      artifacts = null;
    }

    const updated = await this.repository.upsertInvoice({
      clinicId: invoice.clinicId,
      subscriptionId: invoice.subscriptionId,
      provider: invoice.provider,
      providerInvoiceId: updatedPayment.providerInvoiceId,
      providerSubscriptionId:
        updatedPayment.providerSubscriptionId || invoice.providerSubscriptionId,
      status: updatedPayment.status,
      billingType: updatedPayment.billingType,
      amountBrl: updatedPayment.amountBrl,
      dueDate: updatedPayment.dueDate,
      originalDueDate: updatedPayment.originalDueDate,
      paidAt: updatedPayment.paidAt,
      invoiceUrl: artifacts?.invoiceUrl || updatedPayment.invoiceUrl,
      bankSlipUrl: artifacts?.bankSlipUrl || updatedPayment.bankSlipUrl,
      transactionReceiptUrl:
        artifacts?.transactionReceiptUrl || updatedPayment.transactionReceiptUrl,
      pixPayload: artifacts?.pix?.payload || updatedPayment.pixPayload,
      pixEncodedImage:
        artifacts?.pix?.encodedImage || updatedPayment.pixEncodedImage,
    });

    return {
      payment: updated,
    };
  }

  async ingestProviderWebhook(input: IngestProviderWebhookInput) {
    const providerEvent = await this.billingGateway.parseWebhookToProviderEvent(
      input.rawBody,
      input.headers,
      input.requestId
    );
    const mapped = await this.billingGateway.mapProviderEventToBillingEvent(
      providerEvent
    );
    const clinicId = await this.resolveClinicIdFromWebhook(mapped);

    const eventRecord: Omit<BillingEvent, "id"> = {
      ...mapped,
      clinicId,
    };

    const persistedEventId = await this.repository.recordBillingEvent(eventRecord);
    const queueEvent = createCortexEvent({
      id: persistedEventId,
      source: mapped.provider,
      type: `billing.${mapped.eventType}`,
      environment: config.appEnvironment,
      clinicId,
      idempotencyKey: mapped.providerEventId,
      requestId: input.requestId,
      occurredAt: mapped.occurredAt,
      payload: eventRecord,
      metadata: {
        provider: mapped.provider,
        providerInvoiceId: mapped.providerInvoiceId,
        providerSubscriptionId: mapped.providerSubscriptionId,
      },
    });

    const queued = await this.queues.enqueue({
      queueName: "billing-events",
      jobName: queueEvent.type,
      payload: queueEvent,
      idempotencyKey: queueEvent.idempotencyKey,
    });

    if (!queued.queued) {
      await this.processQueuedEvent(queueEvent);
    }

    return {
      received: true,
      queued: queued.queued,
      eventId: persistedEventId,
      providerEventId: mapped.providerEventId,
    };
  }

  async processQueuedEvent(event: CortexEvent) {
    const billingEvent = this.parseQueuedBillingEvent(event);
    const clinicId =
      normalizeText(billingEvent.clinicId) ||
      (await this.resolveClinicIdFromWebhook(billingEvent));

    if (!clinicId) {
      return {
        accepted: true,
        skipped: true,
        reason: "unmatched_clinic",
      };
    }

    const currentSubscription = billingEvent.providerSubscriptionId
      ? await this.repository.getSubscriptionByProviderId(
          billingEvent.provider,
          billingEvent.providerSubscriptionId
        )
      : await this.repository.getLatestSubscriptionForClinic(clinicId);

    let updatedSubscription = currentSubscription;
    if (currentSubscription) {
      const plan =
        currentSubscription.planId || currentSubscription.desiredPlanKey
          ? await this.repository.getPlanByIdOrKey(
              currentSubscription.planId || currentSubscription.desiredPlanKey || ""
            )
          : null;

      if (currentSubscription.providerSubscriptionId) {
        await this.syncPaymentsFromProvider(currentSubscription);
      }

      updatedSubscription = await this.repository.upsertSubscription({
        clinicId: currentSubscription.clinicId,
        provider: currentSubscription.provider,
        providerCustomerId: currentSubscription.providerCustomerId,
        providerSubscriptionId: currentSubscription.providerSubscriptionId,
        providerCheckoutSessionId: currentSubscription.providerCheckoutSessionId,
        planId: currentSubscription.planId,
        desiredPlanKey: currentSubscription.desiredPlanKey,
        status: this.resolveSubscriptionStatusFromSignal(
          currentSubscription,
          billingEvent.normalizedStatus
        ),
        billingType: currentSubscription.billingType,
        cycle: currentSubscription.cycle,
        amountBrl: currentSubscription.amountBrl,
        nextDueDate: currentSubscription.nextDueDate,
        currentPeriodStart: currentSubscription.currentPeriodStart,
        currentPeriodEnd: currentSubscription.currentPeriodEnd,
        trialStartedAt: currentSubscription.trialStartedAt,
        trialEndsAt: currentSubscription.trialEndsAt,
        cancelledAt:
          this.resolveSubscriptionStatusFromSignal(
            currentSubscription,
            billingEvent.normalizedStatus
          ) === "canceled"
            ? new Date().toISOString()
            : currentSubscription.cancelledAt,
        cancelAtCycleEnd: currentSubscription.cancelAtCycleEnd,
        cancelRenewalRequestedAt: currentSubscription.cancelRenewalRequestedAt,
        paymentMethodType: currentSubscription.paymentMethodType,
        cardBrand: currentSubscription.cardBrand,
        cardLast4: currentSubscription.cardLast4,
        paymentMethodUpdatedAt: currentSubscription.paymentMethodUpdatedAt,
        providerStatus:
          this.extractProviderStatusFromEventPayload(billingEvent.payload) ||
          currentSubscription.providerStatus,
      });

      if (plan) {
        await this.repository.upsertClinicEntitlements({
          clinicId,
          planKey: normalizePlanKey(plan.name),
          subscriptionId: updatedSubscription.id,
          status: updatedSubscription.status,
          maxDoctors:
            typeof plan.max_doctors === "number" ? plan.max_doctors : 0,
          maxSecretaries:
            typeof plan.max_secretaries === "number"
              ? plan.max_secretaries
              : 0,
          maxPatients:
            typeof plan.max_patients === "number" ? plan.max_patients : 0,
        });
      }
    } else if (billingEvent.providerInvoiceId) {
      const existingInvoice = await this.repository.getInvoiceByProviderId(
        billingEvent.provider,
        billingEvent.providerInvoiceId
      );
      if (existingInvoice) {
        await this.repository.upsertInvoice({
          clinicId,
          subscriptionId: existingInvoice.subscriptionId,
          provider: existingInvoice.provider,
          providerInvoiceId: existingInvoice.providerInvoiceId,
          providerSubscriptionId:
            existingInvoice.providerSubscriptionId ||
            billingEvent.providerSubscriptionId,
          status: this.extractInvoiceStatusFromEventPayload(billingEvent.payload),
          billingType: existingInvoice.billingType,
          amountBrl: existingInvoice.amountBrl,
          dueDate: existingInvoice.dueDate,
          originalDueDate: existingInvoice.originalDueDate,
          paidAt: existingInvoice.paidAt,
          invoiceUrl: existingInvoice.invoiceUrl,
          bankSlipUrl: existingInvoice.bankSlipUrl,
          transactionReceiptUrl: existingInvoice.transactionReceiptUrl,
          pixPayload: existingInvoice.pixPayload,
          pixEncodedImage: existingInvoice.pixEncodedImage,
        });
      }
    }

    return {
      accepted: true,
      clinicId,
      subscriptionId: updatedSubscription?.id || null,
      status: updatedSubscription?.status || null,
    };
  }

  private async buildBillingState(clinicId: string): Promise<BillingStateResponse> {
    const [subscription, entitlements, customer] = await Promise.all([
      this.repository.getLatestSubscriptionForClinic(clinicId),
      this.repository.getClinicEntitlements(clinicId),
      this.repository.getBillingCustomer(clinicId, BILLING_PROVIDER),
    ]);

    return {
      subscription,
      entitlements,
      customer,
      paymentMethodSummary: buildPaymentMethodSummary(subscription),
      trial: buildTrialSummary(subscription),
    };
  }

  private validateCustomerInput(
    input: StartClinicSubscriptionRequest["customer"],
    fallbackName: string
  ) {
    const name = normalizeText(input.name) || fallbackName;
    const holderName = normalizeText(input.holderName) || name;
    const email = normalizeText(input.email);
    const phone = normalizeDigits(input.phone);
    const taxId = normalizeDigits(input.taxId);
    const postalCode = normalizeDigits(input.postalCode);
    const addressNumber = normalizeText(input.addressNumber);

    if (!email) throw new HttpError(400, "Informe o e-mail de cobrança.");
    if (!phone) throw new HttpError(400, "Informe o telefone de cobrança.");
    if (!taxId || taxId.length < 11) {
      throw new HttpError(400, "Informe um CPF ou CNPJ válido.");
    }
    if (!postalCode || postalCode.length < 8) {
      throw new HttpError(400, "Informe um CEP válido para a cobrança.");
    }
    if (!addressNumber) {
      throw new HttpError(400, "Informe o número do endereço de cobrança.");
    }

    return {
      name,
      holderName,
      email,
      phone,
      taxId,
      postalCode,
      addressNumber,
      addressComplement: normalizeText(input.addressComplement),
    };
  }

  private validateCardInput(
    input: StartClinicSubscriptionRequest["paymentMethod"]["card"]
  ) {
    const sanitized = sanitizeCardInput(input);
    if (!sanitized.number || sanitized.number.length < 13) {
      throw new HttpError(400, "Informe um número de cartão válido.");
    }
    if (!sanitized.expiryMonth || sanitized.expiryMonth.length < 2) {
      throw new HttpError(400, "Informe um mês de validade válido.");
    }
    if (!sanitized.expiryYear || sanitized.expiryYear.length < 4) {
      throw new HttpError(400, "Informe um ano de validade válido.");
    }
    if (!sanitized.ccv || sanitized.ccv.length < 3) {
      throw new HttpError(400, "Informe um código de segurança válido.");
    }

    return sanitized;
  }

  private async syncPaymentsFromProvider(subscription: BillingSubscription) {
    if (!subscription.providerSubscriptionId) return [] as BillingInvoice[];

    const payments = await this.billingGateway.listSubscriptionPayments({
      providerSubscriptionId: subscription.providerSubscriptionId,
      limit: 100,
      offset: 0,
    });

    const invoices: BillingInvoice[] = [];
    for (const payment of payments) {
      invoices.push(
        await this.repository.upsertInvoice(
          buildInvoicePayload(payment, subscription)
        )
      );
    }

    return invoices;
  }

  private resolveSubscriptionStatusFromSignal(
    current: BillingSubscription,
    next: BillingSubscriptionStatus | null | undefined
  ) {
    if (!next) return current.status;

    if (
      current.status === "trialing" &&
      isFutureDate(current.trialEndsAt) &&
      next !== "past_due" &&
      next !== "unpaid" &&
      next !== "canceled"
    ) {
      return "trialing" as const;
    }

    return next;
  }

  private extractProviderStatusFromEventPayload(payload: Record<string, unknown>) {
    const payment =
      payload.payment && typeof payload.payment === "object"
        ? (payload.payment as Record<string, unknown>)
        : null;

    return (
      normalizeText(payment?.status) ||
      normalizeText(payload.status) ||
      normalizeText(payload.event)
    );
  }

  private extractInvoiceStatusFromEventPayload(payload: Record<string, unknown>) {
    const payment =
      payload.payment && typeof payload.payment === "object"
        ? (payload.payment as Record<string, unknown>)
        : null;

    return invoiceStatusFromAsaasPaymentStatus(
      normalizeText(payment?.status),
      Boolean(payment?.deleted)
    );
  }

  private parseQueuedBillingEvent(event: CortexEvent): BillingEvent {
    if (!event.payload || typeof event.payload !== "object") {
      throw new HttpError(400, "Evento de billing sem payload válido.");
    }

    const payload = event.payload as Partial<BillingEvent>;
    return {
      id: String(payload.id || event.id),
      provider: BILLING_PROVIDER,
      providerEventId:
        normalizeText(payload.providerEventId) || event.idempotencyKey,
      eventType: normalizeText(payload.eventType) || event.type,
      clinicId: normalizeText(payload.clinicId),
      providerCustomerId: normalizeText(payload.providerCustomerId),
      providerSubscriptionId: normalizeText(payload.providerSubscriptionId),
      providerInvoiceId: normalizeText(payload.providerInvoiceId),
      externalReference: normalizeText(payload.externalReference),
      normalizedStatus:
        payload.normalizedStatus || null,
      occurredAt: normalizeText(payload.occurredAt) || event.occurredAt,
      payload:
        payload.payload && typeof payload.payload === "object"
          ? (payload.payload as Record<string, unknown>)
          : {},
    };
  }

  private async resolveClinicIdFromWebhook(
    event: Pick<
      BillingEvent,
      | "provider"
      | "providerSubscriptionId"
      | "providerCustomerId"
      | "providerInvoiceId"
      | "externalReference"
    >
  ) {
    if (event.providerSubscriptionId) {
      const subscription = await this.repository.getSubscriptionByProviderId(
        event.provider,
        event.providerSubscriptionId
      );
      if (subscription?.clinicId) return subscription.clinicId;
    }

    if (event.providerInvoiceId) {
      const invoice = await this.repository.getInvoiceByProviderId(
        event.provider,
        event.providerInvoiceId
      );
      if (invoice?.clinicId) return invoice.clinicId;
    }

    if (event.providerCustomerId) {
      const customer = await this.repository.getBillingCustomerByProviderId(
        event.provider,
        event.providerCustomerId
      );
      if (customer?.clinicId) return customer.clinicId;
    }

    const externalReference = normalizeText(event.externalReference);
    if (externalReference && isUuid(externalReference)) {
      return externalReference;
    }

    return null;
  }
}
