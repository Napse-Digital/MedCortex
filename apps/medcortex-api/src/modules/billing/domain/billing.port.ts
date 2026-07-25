import type {
  BillingCustomer,
  BillingEvent,
  BillingInvoice,
  BillingInvoiceStatus,
  BillingSubscription,
  BillingSubscriptionStatus,
  ClinicEntitlements,
} from "./billing.types.js";

export const BILLING_PORT = Symbol("BILLING_PORT");
export type BillingProvider = "asaas";

export interface BillingPort {
  getClinicBillingProfile(clinicId: string): Promise<{
    id: string;
    name: string;
    phone: string | null;
    desiredPlan: string | null;
  }>;
  updateClinicDesiredPlan(clinicId: string, desiredPlan: string): Promise<void>;
  getPlanByIdOrKey(planIdOrKey: string): Promise<{
    id: string;
    name: string;
    price_brl: number | null;
    max_doctors: number | null;
    max_secretaries: number | null;
    max_patients: number | null;
  }>;
  getBillingCustomer(clinicId: string, provider: BillingProvider): Promise<BillingCustomer | null>;
  getBillingCustomerByProviderId(provider: BillingProvider, id: string): Promise<BillingCustomer | null>;
  upsertBillingCustomer(input: {
    clinicId: string;
    provider: BillingProvider;
    providerCustomerId: string;
    externalReference?: string | null;
    name: string;
    holderName?: string | null;
    email?: string | null;
    phone?: string | null;
    taxId: string;
    postalCode?: string | null;
    addressNumber?: string | null;
    addressComplement?: string | null;
  }): Promise<BillingCustomer>;
  getLatestSubscriptionForClinic(clinicId: string): Promise<BillingSubscription | null>;
  getSubscriptionById(clinicId: string, id: string): Promise<BillingSubscription | null>;
  getSubscriptionByProviderId(provider: BillingProvider, id: string): Promise<BillingSubscription | null>;
  upsertSubscription(input: {
    clinicId: string;
    provider: BillingProvider;
    providerCustomerId?: string | null;
    providerSubscriptionId?: string | null;
    providerCheckoutSessionId?: string | null;
    planId?: string | null;
    desiredPlanKey?: string | null;
    status: BillingSubscriptionStatus;
    billingType?: string | null;
    cycle?: string | null;
    amountBrl?: number | null;
    nextDueDate?: string | null;
    currentPeriodStart?: string | null;
    currentPeriodEnd?: string | null;
    trialStartedAt?: string | null;
    trialEndsAt?: string | null;
    cancelledAt?: string | null;
    cancelAtCycleEnd?: boolean;
    cancelRenewalRequestedAt?: string | null;
    paymentMethodType?: string | null;
    cardBrand?: string | null;
    cardLast4?: string | null;
    paymentMethodUpdatedAt?: string | null;
    providerStatus?: string | null;
  }): Promise<BillingSubscription>;
  markCancelRenewalRequested(subscriptionId: string, requestedAt: string): Promise<void>;
  getInvoiceByProviderId(provider: BillingProvider, id: string): Promise<BillingInvoice | null>;
  getInvoiceById(clinicId: string, id: string): Promise<BillingInvoice | null>;
  listInvoicesBySubscription(subscriptionId: string): Promise<BillingInvoice[]>;
  upsertInvoice(input: {
    clinicId: string;
    subscriptionId?: string | null;
    provider: BillingProvider;
    providerInvoiceId: string;
    providerSubscriptionId?: string | null;
    status: BillingInvoiceStatus;
    billingType?: string | null;
    amountBrl?: number | null;
    dueDate?: string | null;
    originalDueDate?: string | null;
    paidAt?: string | null;
    invoiceUrl?: string | null;
    bankSlipUrl?: string | null;
    transactionReceiptUrl?: string | null;
    pixPayload?: string | null;
    pixEncodedImage?: string | null;
  }): Promise<BillingInvoice>;
  recordBillingEvent(input: Omit<BillingEvent, "id">): Promise<string>;
  getClinicEntitlements(clinicId: string): Promise<ClinicEntitlements | null>;
  upsertClinicEntitlements(input: {
    clinicId: string;
    planKey: string;
    subscriptionId?: string | null;
    status: BillingSubscriptionStatus;
    maxDoctors: number;
    maxSecretaries: number;
    maxPatients: number;
  }): Promise<ClinicEntitlements>;
}
