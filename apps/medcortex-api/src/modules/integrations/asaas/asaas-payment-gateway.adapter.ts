import { createHash } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { config } from "../../../config.js";
import { HttpError } from "../../../errors.js";
import type {
  BillingGatewayPort,
  BillingPaymentArtifacts,
  CancelSubscriptionRenewalInput,
  CreditCardHolderInput,
  CreditCardInput,
  ListSubscriptionPaymentsInput,
  MapWebhookResult,
  ProviderPayment,
  ProviderWebhookEvent,
  StartClinicSubscriptionInput,
  SyncSubscriptionInput,
  SyncSubscriptionResult,
  UpdatePaymentInput,
  UpdateSubscriptionPaymentMethodInput,
  UpdateSubscriptionPaymentMethodResult,
} from "../../billing/domain/billing-gateway.port.js";
import type {
  BillingInvoiceStatus,
  BillingPaymentMethodType,
  BillingSubscriptionStatus,
  BillingType,
} from "../../billing/domain/billing.types.js";

function parseJson(rawBody: string) {
  try {
    return rawBody.trim() ? JSON.parse(rawBody) : {};
  } catch {
    throw new HttpError(400, "Webhook do Asaas recebeu JSON inválido.");
  }
}

function getHeader(
  headers: Record<string, string | string[] | undefined>,
  name: string
) {
  const value = headers[name.toLowerCase()] || headers[name];
  return Array.isArray(value) ? value[0] : value;
}

function normalizeText(value: unknown) {
  const next = String(value || "").trim();
  return next || null;
}

function normalizeDigits(value: unknown) {
  return String(value || "").replace(/\D+/g, "");
}

function toNumber(value: unknown) {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function removeUndefined<T extends Record<string, unknown>>(input: T) {
  return Object.fromEntries(
    Object.entries(input).filter(([, value]) => value !== undefined)
  ) as T;
}

function paymentMethodTypeFromBillingType(
  billingType: string | null | undefined
): BillingPaymentMethodType {
  const normalized = String(billingType || "").trim().toUpperCase();
  if (normalized === "CREDIT_CARD") return "credit_card";
  if (normalized === "PIX") return "pix";
  if (normalized === "BOLETO") return "boleto";
  return "unknown";
}

function invoiceStatusFromAsaasStatus(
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

function subscriptionStatusFromAsaasStatus(
  status: string | null | undefined
): BillingSubscriptionStatus {
  const normalized = String(status || "").trim().toUpperCase();
  if (normalized === "ACTIVE") return "active";
  if (normalized === "INACTIVE" || normalized === "EXPIRED") {
    return "canceled";
  }
  return "incomplete";
}

function subscriptionStatusFromPaymentSignal(args: {
  eventType?: string | null;
  paymentStatus?: string | null;
}) {
  const paymentStatus = invoiceStatusFromAsaasStatus(args.paymentStatus);
  if (paymentStatus === "paid") return "active" as const;
  if (paymentStatus === "overdue") return "past_due" as const;
  if (paymentStatus === "refunded" || paymentStatus === "canceled") {
    return "unpaid" as const;
  }

  const normalizedEvent = String(args.eventType || "")
    .trim()
    .toUpperCase();
  if (
    normalizedEvent.includes("RECEIVED") ||
    normalizedEvent.includes("CONFIRMED") ||
    normalizedEvent.includes("ACTIVE")
  ) {
    return "active" as const;
  }
  if (normalizedEvent.includes("OVERDUE")) return "past_due" as const;
  if (
    normalizedEvent.includes("REMOVED") ||
    normalizedEvent.includes("DELETED") ||
    normalizedEvent.includes("INACTIVE") ||
    normalizedEvent.includes("EXPIRED")
  ) {
    return "canceled" as const;
  }
  if (
    normalizedEvent.includes("REFUNDED") ||
    normalizedEvent.includes("FAILED") ||
    normalizedEvent.includes("DENIED")
  ) {
    return "unpaid" as const;
  }
  return "incomplete" as const;
}

function extractCardBrand(source: Record<string, unknown>) {
  return normalizeText(source.creditCardBrand || source.brand);
}

function extractCardLast4(source: Record<string, unknown>) {
  const value =
    normalizeDigits(source.creditCardNumber) || normalizeDigits(source.number);
  return value ? value.slice(-4) : null;
}

function buildCreditCardPayload(card: CreditCardInput) {
  return {
    holderName: card.holderName,
    number: normalizeDigits(card.number),
    expiryMonth: normalizeDigits(card.expiryMonth),
    expiryYear: normalizeDigits(card.expiryYear),
    ccv: normalizeDigits(card.ccv),
  };
}

function buildCreditCardHolderInfo(holder: CreditCardHolderInput) {
  return removeUndefined({
    name: holder.name,
    email: holder.email,
    cpfCnpj: normalizeDigits(holder.taxId),
    postalCode: normalizeDigits(holder.postalCode),
    addressNumber: holder.addressNumber,
    addressComplement: normalizeText(holder.addressComplement) || undefined,
    phone: normalizeDigits(holder.phone),
    mobilePhone: normalizeDigits(holder.mobilePhone) || undefined,
  });
}

function buildProviderPayment(
  payload: Record<string, unknown>
): ProviderPayment {
  const creditCard =
    payload.creditCard && typeof payload.creditCard === "object"
      ? (payload.creditCard as Record<string, unknown>)
      : {};

  return {
    providerInvoiceId: String(payload.id || ""),
    providerSubscriptionId: normalizeText(payload.subscription),
    status: invoiceStatusFromAsaasStatus(
      normalizeText(payload.status),
      Boolean(payload.deleted)
    ),
    billingType:
      (normalizeText(payload.billingType) as BillingType | null) ?? null,
    amountBrl: toNumber(payload.value),
    dueDate: normalizeText(payload.dueDate),
    originalDueDate: normalizeText(payload.originalDueDate),
    paidAt:
      normalizeText(payload.clientPaymentDate) ||
      normalizeText(payload.paymentDate),
    invoiceUrl: normalizeText(payload.invoiceUrl),
    bankSlipUrl: normalizeText(payload.bankSlipUrl),
    transactionReceiptUrl: normalizeText(payload.transactionReceiptUrl),
    pixPayload: null,
    pixEncodedImage: null,
    rawPayload: {
      ...payload,
      creditCard: {
        creditCardBrand: extractCardBrand(creditCard),
        creditCardNumber: extractCardLast4(creditCard),
      },
    },
  };
}

@Injectable()
export class AsaasPaymentGatewayAdapter implements BillingGatewayPort {
  private ensureApiKey() {
    if (!config.asaasApiKey) {
      throw new HttpError(503, "ASAAS_API_KEY não está configurada.");
    }
    return config.asaasApiKey;
  }

  private async request(
    pathname: string,
    init: RequestInit,
    query?: Record<string, string | number | undefined | null>
  ) {
    const url = new URL(
      `${config.asaasApiBaseUrl.replace(/\/+$/, "")}${pathname}`
    );

    for (const [key, value] of Object.entries(query || {})) {
      if (value === undefined || value === null || value === "") continue;
      url.searchParams.set(key, String(value));
    }

    const response = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(65_000),
      headers: {
        access_token: this.ensureApiKey(),
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.headers || {}),
      },
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new HttpError(
        response.status >= 500 ? 503 : 502,
        "O Asaas rejeitou a operação de cobrança.",
        {
          source: "asaas",
          statusCode: response.status,
          payload,
        }
      );
    }

    return payload as Record<string, unknown>;
  }

  private async findCustomerByExternalReference(externalReference: string) {
    const payload = await this.request(
      "/v3/customers",
      { method: "GET" },
      {
        externalReference,
        limit: 1,
        offset: 0,
      }
    );

    const data = Array.isArray(payload.data)
      ? (payload.data as Array<Record<string, unknown>>)
      : [];

    return data[0] || null;
  }

  private async getPayment(providerInvoiceId: string) {
    return this.request(`/v3/payments/${encodeURIComponent(providerInvoiceId)}`, {
      method: "GET",
    });
  }

  private async tokenizeCreditCard(args: {
    providerCustomerId: string;
    card: CreditCardInput;
    holder: CreditCardHolderInput;
    remoteIp: string;
  }) {
    return this.request("/v3/creditCard/tokenizeCreditCard", {
      method: "POST",
      body: JSON.stringify({
        customer: args.providerCustomerId,
        creditCard: buildCreditCardPayload(args.card),
        creditCardHolderInfo: buildCreditCardHolderInfo(args.holder),
        remoteIp: args.remoteIp,
      }),
    });
  }

  async ensureCustomer(input: {
    clinicId: string;
    externalReference: string;
    name: string;
    holderName: string;
    email?: string | null;
    phone?: string | null;
    taxId: string;
    postalCode: string;
    addressNumber: string;
    addressComplement?: string | null;
  }) {
    const existing = await this.findCustomerByExternalReference(
      input.externalReference
    );

    const payload =
      existing ||
      (await this.request("/v3/customers", {
        method: "POST",
        body: JSON.stringify({
          name: input.name,
          cpfCnpj: normalizeDigits(input.taxId),
          email: input.email ?? undefined,
          phone: normalizeDigits(input.phone) || undefined,
          mobilePhone: normalizeDigits(input.phone) || undefined,
          postalCode: normalizeDigits(input.postalCode),
          addressNumber: input.addressNumber,
          complement: normalizeText(input.addressComplement) || undefined,
          externalReference: input.externalReference,
        }),
      }));

    return {
      provider: "asaas" as const,
      providerCustomerId: String(payload.id || ""),
      externalReference:
        normalizeText(payload.externalReference) || input.externalReference,
      name: normalizeText(payload.name) || input.name,
      holderName: input.holderName,
      email: normalizeText(payload.email) || input.email || null,
      phone:
        normalizeDigits(payload.mobilePhone) ||
        normalizeDigits(payload.phone) ||
        normalizeDigits(input.phone) ||
        null,
      taxId: normalizeDigits(payload.cpfCnpj) || normalizeDigits(input.taxId),
      postalCode:
        normalizeDigits(payload.postalCode) || normalizeDigits(input.postalCode),
      addressNumber: normalizeText(payload.addressNumber) || input.addressNumber,
      addressComplement:
        normalizeText(payload.complement) ||
        normalizeText(input.addressComplement),
    };
  }

  async startClinicSubscription(input: StartClinicSubscriptionInput) {
    const tokenizedCard = await this.tokenizeCreditCard({
      providerCustomerId: input.providerCustomerId,
      card: input.paymentMethod.card,
      holder: input.paymentMethod.holder,
      remoteIp: input.remoteIp,
    });

    const payload = await this.request("/v3/subscriptions/", {
      method: "POST",
      body: JSON.stringify({
        customer: input.providerCustomerId,
        billingType: input.billingType,
        value: input.amountBrl,
        nextDueDate: input.nextDueDate,
        cycle: input.cycle,
        description: input.description,
        externalReference: input.externalReference,
        creditCardToken: tokenizedCard.creditCardToken,
        creditCardHolderInfo: buildCreditCardHolderInfo(
          input.paymentMethod.holder
        ),
        remoteIp: input.remoteIp,
      }),
    });

    const paymentCard =
      payload.creditCard && typeof payload.creditCard === "object"
        ? (payload.creditCard as Record<string, unknown>)
        : {};

    return {
      provider: "asaas" as const,
      providerCustomerId: String(payload.customer || input.providerCustomerId),
      providerSubscriptionId: String(payload.id || ""),
      providerCheckoutSessionId: normalizeText(payload.checkoutSession),
      externalReference:
        normalizeText(payload.externalReference) || input.externalReference,
      billingType: input.billingType,
      cycle: input.cycle,
      nextDueDate: normalizeText(payload.nextDueDate) || input.nextDueDate,
      paymentMethodType: paymentMethodTypeFromBillingType(input.billingType),
      cardBrand:
        extractCardBrand(paymentCard) || extractCardBrand(tokenizedCard),
      cardLast4:
        extractCardLast4(paymentCard) || extractCardLast4(tokenizedCard),
      normalizedStatus: subscriptionStatusFromAsaasStatus(
        normalizeText(payload.status)
      ),
      providerStatus: normalizeText(payload.status),
      rawPayload: payload,
    };
  }

  async updateSubscriptionPaymentMethod(
    input: UpdateSubscriptionPaymentMethodInput
  ): Promise<UpdateSubscriptionPaymentMethodResult> {
    const tokenizedCard = await this.tokenizeCreditCard({
      providerCustomerId: input.providerCustomerId,
      card: input.paymentMethod.card,
      holder: input.paymentMethod.holder,
      remoteIp: input.remoteIp,
    });

    const payload = await this.request(
      `/v3/subscriptions/${encodeURIComponent(
        input.providerSubscriptionId
      )}/creditCard`,
      {
        method: "PUT",
        body: JSON.stringify({
          creditCardToken: tokenizedCard.creditCardToken,
          creditCardHolderInfo: buildCreditCardHolderInfo(
            input.paymentMethod.holder
          ),
          remoteIp: input.remoteIp,
        }),
      }
    );

    return {
      providerSubscriptionId: input.providerSubscriptionId,
      paymentMethodType: "credit_card",
      cardBrand: extractCardBrand(tokenizedCard),
      cardLast4: extractCardLast4(tokenizedCard),
      providerStatus: normalizeText(payload.status),
      normalizedStatus: subscriptionStatusFromAsaasStatus(
        normalizeText(payload.status)
      ),
      rawPayload: payload,
    };
  }

  async cancelSubscriptionRenewal(input: CancelSubscriptionRenewalInput) {
    await this.request(
      `/v3/subscriptions/${encodeURIComponent(input.providerSubscriptionId)}`,
      { method: "DELETE" }
    );
  }

  async syncSubscription(
    input: SyncSubscriptionInput
  ): Promise<SyncSubscriptionResult> {
    const payload = await this.request(
      `/v3/subscriptions/${encodeURIComponent(input.providerSubscriptionId)}`,
      { method: "GET" }
    );

    return {
      providerSubscriptionId: input.providerSubscriptionId,
      providerStatus: normalizeText(payload.status),
      normalizedStatus: subscriptionStatusFromAsaasStatus(
        normalizeText(payload.status)
      ),
      rawPayload: payload,
    };
  }

  async listSubscriptionPayments(input: ListSubscriptionPaymentsInput) {
    const payload = await this.request(
      `/v3/subscriptions/${encodeURIComponent(input.providerSubscriptionId)}/payments`,
      { method: "GET" },
      {
        status: normalizeText(input.status) || undefined,
        offset: input.offset ?? 0,
        limit: input.limit ?? 20,
      }
    );

    const data = Array.isArray(payload.data)
      ? (payload.data as Array<Record<string, unknown>>)
      : [];

    return data.map(buildProviderPayment);
  }

  async getPaymentArtifacts(providerInvoiceId: string): Promise<BillingPaymentArtifacts> {
    const [payment, billingInfo] = await Promise.all([
      this.getPayment(providerInvoiceId),
      this.request(
        `/v3/payments/${encodeURIComponent(providerInvoiceId)}/billingInfo`,
        {
          method: "GET",
        }
      ),
    ]);

    const pix =
      billingInfo.pix && typeof billingInfo.pix === "object"
        ? (billingInfo.pix as Record<string, unknown>)
        : null;
    const bankSlip =
      billingInfo.bankSlip && typeof billingInfo.bankSlip === "object"
        ? (billingInfo.bankSlip as Record<string, unknown>)
        : null;

    return {
      invoiceUrl: normalizeText(payment.invoiceUrl),
      bankSlipUrl:
        normalizeText(bankSlip?.bankSlipUrl) || normalizeText(payment.bankSlipUrl),
      transactionReceiptUrl: normalizeText(payment.transactionReceiptUrl),
      pix: pix
        ? {
            payload: normalizeText(pix.payload),
            encodedImage: normalizeText(pix.encodedImage),
          }
        : null,
      rawPayload: {
        payment,
        billingInfo,
      },
    };
  }

  async updatePayment(input: UpdatePaymentInput) {
    const currentPayment = await this.getPayment(input.providerInvoiceId);

    const payload = await this.request(
      `/v3/payments/${encodeURIComponent(input.providerInvoiceId)}`,
      {
        method: "PUT",
        body: JSON.stringify({
          billingType: input.billingType,
          value: toNumber(currentPayment.value),
          dueDate: normalizeText(input.dueDate) || normalizeText(currentPayment.dueDate),
          description: normalizeText(currentPayment.description) || undefined,
        }),
      }
    );

    return buildProviderPayment(payload);
  }

  private extractInvoiceId(payment: Record<string, unknown>) {
    return normalizeText(payment.id);
  }

  private extractSubscriptionId(
    payment: Record<string, unknown>,
    payload: Record<string, unknown>
  ) {
    return normalizeText(payment.subscription) || normalizeText(payload.subscription);
  }

  private extractCustomerId(
    payment: Record<string, unknown>,
    payload: Record<string, unknown>
  ) {
    return normalizeText(payment.customer) || normalizeText(payload.customer);
  }

  async parseWebhookToProviderEvent(
    rawBody: string,
    headers: Record<string, string | string[] | undefined>,
    _requestId: string
  ): Promise<ProviderWebhookEvent> {
    if (!config.asaasWebhookToken) {
      throw new HttpError(503, "ASAAS_WEBHOOK_TOKEN não está configurado.");
    }

    const token =
      getHeader(headers, "asaas-access-token") ||
      getHeader(headers, "authorization")?.replace(/^Bearer\s+/i, "");
    if (token !== config.asaasWebhookToken) {
      throw new HttpError(401, "Webhook do Asaas não autorizado.");
    }

    const payload = parseJson(rawBody) as Record<string, unknown>;
    const eventType = String(payload.event || payload.type || "unknown");
    const payment =
      payload.payment && typeof payload.payment === "object"
        ? (payload.payment as Record<string, unknown>)
        : {};
    const sourceId = String(payload.id || payment.id || rawBody);
    const providerEventId = createHash("sha256")
      .update(`asaas:${eventType}:${sourceId}`)
      .digest("hex");

    return {
      provider: "asaas",
      providerEventId,
      eventType,
      occurredAt: new Date().toISOString(),
      payload,
    };
  }

  async mapProviderEventToBillingEvent(
    input: ProviderWebhookEvent
  ): Promise<MapWebhookResult> {
    const payload = input.payload;
    const payment =
      payload.payment && typeof payload.payment === "object"
        ? (payload.payment as Record<string, unknown>)
        : {};

    return {
      provider: "asaas",
      providerEventId: input.providerEventId,
      eventType: input.eventType,
      providerCustomerId: this.extractCustomerId(payment, payload),
      providerSubscriptionId: this.extractSubscriptionId(payment, payload),
      providerInvoiceId: this.extractInvoiceId(payment),
      externalReference:
        normalizeText(payment.externalReference) ||
        normalizeText(payload.externalReference),
      normalizedStatus: subscriptionStatusFromPaymentSignal({
        eventType: input.eventType,
        paymentStatus: normalizeText(payment.status),
      }),
      occurredAt: input.occurredAt,
      payload,
    };
  }
}
