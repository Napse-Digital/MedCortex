import type {
  BillingCustomer,
  BillingCycle,
  BillingEvent,
  BillingInvoiceStatus,
  BillingPaymentMethodType,
  BillingProvider,
  BillingSubscriptionStatus,
  BillingType,
} from "./billing.types.js";

export const BILLING_GATEWAY = Symbol("BILLING_GATEWAY");

export type EnsureBillingCustomerInput = {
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
};

export type CreditCardInput = {
  holderName: string;
  number: string;
  expiryMonth: string;
  expiryYear: string;
  ccv: string;
};

export type CreditCardHolderInput = {
  name: string;
  email: string;
  taxId: string;
  postalCode: string;
  addressNumber: string;
  addressComplement?: string | null;
  phone: string;
  mobilePhone?: string | null;
};

export type StartClinicSubscriptionInput = {
  clinicId: string;
  providerCustomerId: string;
  externalReference: string;
  planId: string;
  planKey: string;
  amountBrl: number;
  billingType: BillingType;
  cycle: BillingCycle;
  nextDueDate: string;
  description: string;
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
    card: CreditCardInput;
    holder: CreditCardHolderInput;
  };
  remoteIp: string;
};

export type StartClinicSubscriptionResult = {
  provider: BillingProvider;
  providerCustomerId: string;
  providerSubscriptionId: string;
  providerCheckoutSessionId?: string | null;
  externalReference: string | null;
  billingType: BillingType;
  cycle: BillingCycle;
  nextDueDate: string | null;
  paymentMethodType: BillingPaymentMethodType;
  cardBrand: string | null;
  cardLast4: string | null;
  normalizedStatus: BillingSubscriptionStatus;
  providerStatus: string | null;
  rawPayload: Record<string, unknown>;
};

export type CancelSubscriptionRenewalInput = {
  providerSubscriptionId: string;
};

export type SyncSubscriptionInput = {
  providerSubscriptionId: string;
};

export type SyncSubscriptionResult = {
  providerSubscriptionId: string;
  providerStatus: string | null;
  normalizedStatus: BillingSubscriptionStatus;
  rawPayload: Record<string, unknown>;
};

export type UpdateSubscriptionPaymentMethodInput = {
  providerCustomerId: string;
  providerSubscriptionId: string;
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
    card: CreditCardInput;
    holder: CreditCardHolderInput;
  };
  remoteIp: string;
};

export type UpdateSubscriptionPaymentMethodResult = {
  providerSubscriptionId: string;
  paymentMethodType: BillingPaymentMethodType;
  cardBrand: string | null;
  cardLast4: string | null;
  providerStatus: string | null;
  normalizedStatus: BillingSubscriptionStatus;
  rawPayload: Record<string, unknown>;
};

export type ProviderPayment = {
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
  rawPayload: Record<string, unknown>;
};

export type ListSubscriptionPaymentsInput = {
  providerSubscriptionId: string;
  status?: string | null;
  offset?: number;
  limit?: number;
};

export type BillingPaymentArtifacts = {
  invoiceUrl: string | null;
  bankSlipUrl: string | null;
  transactionReceiptUrl: string | null;
  pix: {
    payload: string | null;
    encodedImage: string | null;
  } | null;
  rawPayload: Record<string, unknown>;
};

export type UpdatePaymentInput = {
  providerInvoiceId: string;
  billingType: BillingType;
  dueDate?: string | null;
};

export type ProviderWebhookEvent = {
  provider: BillingProvider;
  providerEventId: string;
  eventType: string;
  occurredAt: string;
  payload: Record<string, unknown>;
};

export type MapWebhookResult = Omit<BillingEvent, "id" | "clinicId">;

export interface BillingGatewayPort {
  ensureCustomer(
    input: EnsureBillingCustomerInput
  ): Promise<Pick<BillingCustomer, "provider" | "providerCustomerId" | "externalReference" | "name" | "email" | "phone" | "taxId">>;
  startClinicSubscription(
    input: StartClinicSubscriptionInput
  ): Promise<StartClinicSubscriptionResult>;
  updateSubscriptionPaymentMethod(
    input: UpdateSubscriptionPaymentMethodInput
  ): Promise<UpdateSubscriptionPaymentMethodResult>;
  cancelSubscriptionRenewal(
    input: CancelSubscriptionRenewalInput
  ): Promise<void>;
  syncSubscription(input: SyncSubscriptionInput): Promise<SyncSubscriptionResult>;
  listSubscriptionPayments(
    input: ListSubscriptionPaymentsInput
  ): Promise<ProviderPayment[]>;
  getPaymentArtifacts(providerInvoiceId: string): Promise<BillingPaymentArtifacts>;
  updatePayment(input: UpdatePaymentInput): Promise<ProviderPayment>;
  parseWebhookToProviderEvent(
    rawBody: string,
    headers: Record<string, string | string[] | undefined>,
    requestId: string
  ): Promise<ProviderWebhookEvent>;
  mapProviderEventToBillingEvent(
    input: ProviderWebhookEvent
  ): Promise<MapWebhookResult>;
}
