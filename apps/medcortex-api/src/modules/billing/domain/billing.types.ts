export type BillingProvider = "asaas";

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

export type BillingInvoiceStatus =
  | "pending"
  | "paid"
  | "overdue"
  | "refunded"
  | "in_review"
  | "canceled";

export type BillingCycle =
  | "WEEKLY"
  | "BIWEEKLY"
  | "MONTHLY"
  | "BIMONTHLY"
  | "QUARTERLY"
  | "SEMIANNUALLY"
  | "YEARLY";

export type BillingCustomer = {
  id: string;
  clinicId: string;
  provider: BillingProvider;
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
  provider: BillingProvider;
  providerCustomerId: string | null;
  providerSubscriptionId: string | null;
  providerCheckoutSessionId: string | null;
  planId: string | null;
  desiredPlanKey: string | null;
  status: BillingSubscriptionStatus;
  billingType: BillingType | null;
  cycle: BillingCycle | null;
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

export type BillingInvoice = {
  id: string;
  clinicId: string;
  subscriptionId: string | null;
  provider: BillingProvider;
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

export type BillingEvent = {
  id: string;
  provider: BillingProvider;
  providerEventId: string;
  eventType: string;
  clinicId: string | null;
  providerCustomerId: string | null;
  providerSubscriptionId: string | null;
  providerInvoiceId: string | null;
  externalReference: string | null;
  normalizedStatus: BillingSubscriptionStatus | null;
  occurredAt: string;
  payload: Record<string, unknown>;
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
