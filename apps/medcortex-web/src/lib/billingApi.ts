import { getInternalServiceUrl } from "@/lib/internalServiceOrigin";
import { getCsrfHeaders } from "@/lib/authApi";
import { TeamApiError } from "@/lib/teamApi";

export type BillingSubscriptionStatus =
  | "trialing"
  | "active"
  | "past_due"
  | "unpaid"
  | "canceled"
  | "incomplete";

export type BillingType = "BOLETO" | "CREDIT_CARD" | "PIX";

export type BillingPaymentMethodType =
  | "credit_card"
  | "pix"
  | "boleto"
  | "unknown";

export type BillingCustomer = {
  id: string;
  clinicId: string;
  provider: string;
  providerCustomerId: string;
  externalReference: string | null;
  name: string;
  holderName: string | null;
  email: string | null;
  phone: string | null;
  taxId: string;
  postalCode: string | null;
  addressNumber: string | null;
  addressComplement: string | null;
  createdAt: string;
  updatedAt: string;
};

export type BillingPaymentMethodSummary = {
  type: BillingPaymentMethodType;
  cardBrand: string | null;
  cardLast4: string | null;
  updatedAt: string | null;
};

export type BillingSubscription = {
  id: string;
  clinicId: string;
  provider: string;
  providerCustomerId: string | null;
  providerSubscriptionId: string | null;
  providerCheckoutSessionId: string | null;
  planId: string | null;
  desiredPlanKey: string | null;
  status: BillingSubscriptionStatus;
  billingType: BillingType | null;
  cycle: string | null;
  amountBrl: number | null;
  nextDueDate: string | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  trialStartedAt: string | null;
  trialEndsAt: string | null;
  cancelledAt: string | null;
  cancelAtCycleEnd: boolean;
  cancelRenewalRequestedAt: string | null;
  paymentMethodType: BillingPaymentMethodType | null;
  cardBrand: string | null;
  cardLast4: string | null;
  paymentMethodUpdatedAt: string | null;
  providerStatus: string | null;
  createdAt: string;
  updatedAt: string;
};

export type BillingInvoiceStatus =
  | "pending"
  | "paid"
  | "overdue"
  | "refunded"
  | "in_review"
  | "canceled";

export type BillingInvoice = {
  id: string;
  clinicId: string;
  subscriptionId: string | null;
  provider: string;
  providerInvoiceId: string;
  providerSubscriptionId: string | null;
  status: BillingInvoiceStatus;
  billingType: BillingType | null;
  amountBrl: number | null;
  dueDate: string | null;
  originalDueDate: string | null;
  paidAt: string | null;
  invoiceUrl: string | null;
  bankSlipUrl: string | null;
  transactionReceiptUrl: string | null;
  pixPayload: string | null;
  pixEncodedImage: string | null;
  createdAt: string;
  updatedAt: string;
};

export type BillingPaymentArtifacts = {
  invoiceUrl: string | null;
  bankSlipUrl: string | null;
  transactionReceiptUrl: string | null;
  pix: {
    payload: string | null;
    encodedImage: string | null;
  } | null;
};

export type ClinicEntitlements = {
  clinicId: string;
  planKey: string;
  subscriptionId: string | null;
  status: BillingSubscriptionStatus;
  maxDoctors: number;
  maxSecretaries: number;
  maxPatients: number;
  updatedAt: string;
};

export type BillingTrialSummary = {
  startsAt: string | null;
  endsAt: string | null;
  nextChargeAt: string | null;
  status: "eligible" | "trialing" | "ended" | "not_applicable";
};

export type ClinicBillingState = {
  subscription: BillingSubscription | null;
  entitlements: ClinicEntitlements | null;
  customer: BillingCustomer | null;
  paymentMethodSummary: BillingPaymentMethodSummary | null;
  trial: BillingTrialSummary;
};

export type BillingScreenMode = "onboarding" | "settings";

export type CreateClinicSubscriptionInput = {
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
};

export type UpdateClinicSubscriptionPaymentMethodInput =
  CreateClinicSubscriptionInput["customer"] extends infer Customer
    ? {
        customer: Customer & {
          name: string;
          holderName: string;
          email: string;
          phone: string;
          taxId: string;
          postalCode: string;
          addressNumber: string;
          addressComplement?: string | null;
        };
        paymentMethod: CreateClinicSubscriptionInput["paymentMethod"];
      }
    : never;

export type UpdateClinicPaymentInput = {
  billingType: BillingType;
  dueDate?: string | null;
};

export type BillingListPaymentsInput = {
  status?: string | null;
  limit?: number;
  offset?: number;
};

type ApiErrorPayload = {
  code?: string;
  message?: string;
};

function getEnvelopeError(payload: Record<string, unknown>) {
  if (payload.ok !== false) return null;
  if (!payload.error || typeof payload.error !== "object") return null;
  return payload.error as ApiErrorPayload;
}

function unwrapEnvelope<T>(payload: Record<string, unknown>) {
  if (
    payload.ok === true &&
    Object.prototype.hasOwnProperty.call(payload, "data")
  ) {
    return payload.data as T;
  }

  return payload as T;
}

async function request<T>(path: string, init?: RequestInit) {
  let response: Response;
  const headers = new Headers(init?.headers);
  headers.set("Content-Type", "application/json");
  if (init?.method && init.method !== "GET") {
    Object.entries(getCsrfHeaders()).forEach(([key, value]) => headers.set(key, value));
  }

  try {
    response = await fetch(getInternalServiceUrl("team", path), {
      ...init,
      credentials: "include",
      headers,
    });
  } catch {
    throw new TeamApiError(
      "Serviço interno de billing indisponível. Verifique se o conector está ativo.",
      503
    );
  }

  const raw = await response.text();
  let payload: Record<string, unknown> = {};

  if (raw) {
    try {
      payload = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      payload = {};
    }
  }

  const envelopeError = getEnvelopeError(payload);

  if (!response.ok || envelopeError) {
    if (response.status === 401) {
      throw new TeamApiError("Sua sessão expirou. Faça login novamente.", 401);
    }

    const message = String(
      envelopeError?.message ||
        payload.error ||
        "Falha ao comunicar com o serviço de billing."
    );

    throw new TeamApiError(message, response.status);
  }

  return unwrapEnvelope<T>(payload);
}

export function getClinicBillingState(clinicId: string) {
  return request<ClinicBillingState>(
    `/billing/clinics/${encodeURIComponent(clinicId)}/subscription`
  );
}

export function createClinicSubscription(
  clinicId: string,
  input: CreateClinicSubscriptionInput
) {
  return request<ClinicBillingState>(
    `/billing/clinics/${encodeURIComponent(clinicId)}/subscriptions`,
    {
      method: "POST",
      body: JSON.stringify(input),
    }
  );
}

export function updateClinicSubscriptionPaymentMethod(
  clinicId: string,
  subscriptionId: string,
  input: UpdateClinicSubscriptionPaymentMethodInput
) {
  return request<ClinicBillingState>(
    `/billing/clinics/${encodeURIComponent(
      clinicId
    )}/subscriptions/${encodeURIComponent(subscriptionId)}/payment-method`,
    {
      method: "PUT",
      body: JSON.stringify(input),
    }
  );
}

export function cancelClinicSubscriptionRenewal(
  clinicId: string,
  subscriptionId: string
) {
  return request<ClinicBillingState>(
    `/billing/clinics/${encodeURIComponent(
      clinicId
    )}/subscriptions/${encodeURIComponent(subscriptionId)}/cancel-renewal`,
    {
      method: "POST",
    }
  );
}

export function getClinicPayments(
  clinicId: string,
  input: BillingListPaymentsInput = {}
) {
  const query = new URLSearchParams();
  if (input.status) query.set("status", input.status);
  if (typeof input.limit === "number") query.set("limit", String(input.limit));
  if (typeof input.offset === "number") {
    query.set("offset", String(input.offset));
  }

  const suffix = query.toString() ? `?${query.toString()}` : "";
  return request<{ payments: BillingInvoice[] }>(
    `/billing/clinics/${encodeURIComponent(clinicId)}/payments${suffix}`
  );
}

export function getClinicPaymentArtifacts(clinicId: string, paymentId: string) {
  return request<{ payment: BillingInvoice; artifacts: BillingPaymentArtifacts }>(
    `/billing/clinics/${encodeURIComponent(
      clinicId
    )}/payments/${encodeURIComponent(paymentId)}/billing-artifacts`
  );
}

export function updateClinicPayment(
  clinicId: string,
  paymentId: string,
  input: UpdateClinicPaymentInput
) {
  return request<{ payment: BillingInvoice }>(
    `/billing/clinics/${encodeURIComponent(
      clinicId
    )}/payments/${encodeURIComponent(paymentId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    }
  );
}
