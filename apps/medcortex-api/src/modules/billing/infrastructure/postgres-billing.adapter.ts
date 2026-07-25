import { Injectable } from "@nestjs/common";
import { HttpError } from "../../../errors.js";
import { PostgresDatabase } from "../../persistence/postgres/postgres.database.js";
import type { BillingPort, BillingProvider } from "../domain/billing.port.js";
import type {
  BillingCustomer,
  BillingEvent,
  BillingInvoice,
  BillingSubscription,
  ClinicEntitlements,
} from "../domain/billing.types.js";

type Row = Record<string, any>;
const numberOrNull = (value: unknown) => value == null ? null : Number(value);
const customer = (r: Row): BillingCustomer => ({
  id: r.id, clinicId: r.clinic_id, provider: r.provider, providerCustomerId: r.provider_customer_id,
  externalReference: r.external_reference, name: r.name, holderName: r.holder_name, email: r.email,
  phone: r.phone, taxId: r.tax_id, postalCode: r.postal_code, addressNumber: r.address_number,
  addressComplement: r.address_complement, createdAt: r.created_at, updatedAt: r.updated_at,
});
const subscription = (r: Row): BillingSubscription => ({
  id: r.id, clinicId: r.clinic_id, provider: r.provider, providerCustomerId: r.provider_customer_id,
  providerSubscriptionId: r.provider_subscription_id, providerCheckoutSessionId: r.provider_checkout_session_id,
  planId: r.plan_id, desiredPlanKey: r.desired_plan_key, status: r.status, billingType: r.billing_type,
  cycle: r.cycle, amountBrl: numberOrNull(r.amount_brl), nextDueDate: r.next_due_date,
  currentPeriodStart: r.current_period_start, currentPeriodEnd: r.current_period_end,
  trialStartedAt: r.trial_started_at, trialEndsAt: r.trial_ends_at, cancelledAt: r.cancelled_at,
  cancelAtCycleEnd: Boolean(r.cancel_at_cycle_end), cancelRenewalRequestedAt: r.cancel_renewal_requested_at,
  paymentMethodType: r.payment_method_type, cardBrand: r.card_brand, cardLast4: r.card_last4,
  paymentMethodUpdatedAt: r.payment_method_updated_at, providerStatus: r.provider_status,
  createdAt: r.created_at, updatedAt: r.updated_at,
});
const invoice = (r: Row): BillingInvoice => ({
  id: r.id, clinicId: r.clinic_id, subscriptionId: r.subscription_id, provider: r.provider,
  providerInvoiceId: r.provider_invoice_id, providerSubscriptionId: r.provider_subscription_id,
  status: r.status, billingType: r.billing_type, amountBrl: numberOrNull(r.amount_brl),
  dueDate: r.due_date, originalDueDate: r.original_due_date, paidAt: r.paid_at,
  invoiceUrl: r.invoice_url, bankSlipUrl: r.bank_slip_url,
  transactionReceiptUrl: r.transaction_receipt_url, pixPayload: r.pix_payload,
  pixEncodedImage: r.pix_encoded_image, createdAt: r.created_at, updatedAt: r.updated_at,
});
const entitlements = (r: Row): ClinicEntitlements => ({
  clinicId: r.clinic_id, planKey: r.plan_key, subscriptionId: r.subscription_id, status: r.status,
  maxDoctors: r.max_doctors, maxSecretaries: r.max_secretaries, maxPatients: r.max_patients,
  updatedAt: r.updated_at,
});

@Injectable()
export class PostgresBillingAdapter implements BillingPort {
  constructor(private readonly db: PostgresDatabase) {}

  private async one<T>(query: string, values: unknown[], map: (row: Row) => T) {
    const result = await this.db.query(query, values);
    return result.rows[0] ? map(result.rows[0]) : null;
  }

  async getClinicBillingProfile(clinicId: string) {
    const result = await this.db.query<Row>(
      "select id,name,phone,desired_plan from clinics where id=$1",
      [clinicId]
    );
    if (!result.rows[0]) throw new HttpError(404, "Clinica nao encontrada para billing.");
    const row = result.rows[0];
    return { id: row.id, name: row.name || "MedCortex", phone: row.phone, desiredPlan: row.desired_plan };
  }

  async updateClinicDesiredPlan(clinicId: string, desiredPlan: string) {
    await this.db.query("update clinics set desired_plan=$1 where id=$2", [desiredPlan, clinicId]);
  }

  async getPlanByIdOrKey(planIdOrKey: string) {
    const result = await this.db.query<Row>(
      "select id,name,price_brl,max_doctors,max_secretaries,max_patients from plans where id=$1 or lower(name)=lower($1) limit 1",
      [planIdOrKey]
    );
    if (!result.rows[0]) throw new HttpError(404, "Plano de billing nao encontrado.");
    const row = result.rows[0];
    return {
      id: String(row.id),
      name: String(row.name),
      price_brl: numberOrNull(row.price_brl),
      max_doctors: numberOrNull(row.max_doctors),
      max_secretaries: numberOrNull(row.max_secretaries),
      max_patients: numberOrNull(row.max_patients),
    };
  }

  getBillingCustomer(clinicId: string, provider: BillingProvider) {
    return this.one("select * from billing_customers where clinic_id=$1 and provider=$2 limit 1", [clinicId, provider], customer);
  }
  getBillingCustomerByProviderId(provider: BillingProvider, id: string) {
    return this.one("select * from billing_customers where provider=$1 and provider_customer_id=$2 limit 1", [provider, id], customer);
  }
  async upsertBillingCustomer(input: Parameters<BillingPort["upsertBillingCustomer"]>[0]) {
    const result = await this.db.query<Row>(
      `insert into billing_customers(clinic_id,provider,provider_customer_id,external_reference,name,holder_name,email,phone,tax_id,postal_code,address_number,address_complement)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       on conflict (clinic_id,provider) do update set provider_customer_id=excluded.provider_customer_id,
         external_reference=excluded.external_reference,name=excluded.name,holder_name=excluded.holder_name,
         email=excluded.email,phone=excluded.phone,tax_id=excluded.tax_id,postal_code=excluded.postal_code,
         address_number=excluded.address_number,address_complement=excluded.address_complement
       returning *`,
      [input.clinicId,input.provider,input.providerCustomerId,input.externalReference ?? null,input.name,input.holderName ?? null,input.email ?? null,input.phone ?? null,input.taxId,input.postalCode ?? null,input.addressNumber ?? null,input.addressComplement ?? null]
    );
    return customer(result.rows[0]);
  }
  getLatestSubscriptionForClinic(clinicId: string) {
    return this.one("select * from subscriptions where clinic_id=$1 order by created_at desc limit 1", [clinicId], subscription);
  }
  getSubscriptionById(clinicId: string, id: string) {
    return this.one("select * from subscriptions where clinic_id=$1 and id=$2 limit 1", [clinicId, id], subscription);
  }
  getSubscriptionByProviderId(provider: BillingProvider, id: string) {
    return this.one("select * from subscriptions where provider=$1 and provider_subscription_id=$2 limit 1", [provider, id], subscription);
  }
  async upsertSubscription(input: Parameters<BillingPort["upsertSubscription"]>[0]) {
    if (!input.providerSubscriptionId && !input.providerCheckoutSessionId) {
      throw new HttpError(400, "Assinatura sem identificador idempotente do provider.");
    }
    const existingBySubscription = input.providerSubscriptionId
      ? await this.getSubscriptionByProviderId(input.provider, input.providerSubscriptionId)
      : null;
    const conflictTarget = input.providerCheckoutSessionId && !existingBySubscription
      ? "(provider,provider_checkout_session_id)"
      : "(provider,provider_subscription_id)";
    const result = await this.db.query<Row>(
      `insert into subscriptions(clinic_id,provider,provider_customer_id,provider_subscription_id,provider_checkout_session_id,plan_id,desired_plan_key,status,billing_type,cycle,amount_brl,next_due_date,current_period_start,current_period_end,trial_started_at,trial_ends_at,cancelled_at,cancel_at_cycle_end,cancel_renewal_requested_at,payment_method_type,card_brand,card_last4,payment_method_updated_at,provider_status)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)
       on conflict ${conflictTarget} do update set provider_subscription_id=coalesce(excluded.provider_subscription_id,subscriptions.provider_subscription_id),
         provider_checkout_session_id=coalesce(excluded.provider_checkout_session_id,subscriptions.provider_checkout_session_id),
         status=excluded.status, plan_id=excluded.plan_id,
         desired_plan_key=excluded.desired_plan_key, amount_brl=excluded.amount_brl,next_due_date=excluded.next_due_date,
         current_period_start=excluded.current_period_start,current_period_end=excluded.current_period_end,
         trial_started_at=excluded.trial_started_at,trial_ends_at=excluded.trial_ends_at,cancelled_at=excluded.cancelled_at,
         cancel_at_cycle_end=excluded.cancel_at_cycle_end,cancel_renewal_requested_at=excluded.cancel_renewal_requested_at,
         payment_method_type=excluded.payment_method_type,card_brand=excluded.card_brand,card_last4=excluded.card_last4,
         payment_method_updated_at=excluded.payment_method_updated_at,provider_status=excluded.provider_status
       returning *`,
      [input.clinicId,input.provider,input.providerCustomerId ?? null,input.providerSubscriptionId ?? null,input.providerCheckoutSessionId ?? null,input.planId ?? null,input.desiredPlanKey ?? null,input.status,input.billingType ?? null,input.cycle ?? null,input.amountBrl ?? null,input.nextDueDate ?? null,input.currentPeriodStart ?? null,input.currentPeriodEnd ?? null,input.trialStartedAt ?? null,input.trialEndsAt ?? null,input.cancelledAt ?? null,input.cancelAtCycleEnd ?? false,input.cancelRenewalRequestedAt ?? null,input.paymentMethodType ?? null,input.cardBrand ?? null,input.cardLast4 ?? null,input.paymentMethodUpdatedAt ?? null,input.providerStatus ?? null]
    );
    return subscription(result.rows[0]);
  }
  async markCancelRenewalRequested(subscriptionId: string, requestedAt: string) {
    await this.db.query("update subscriptions set cancel_at_cycle_end=true,cancel_renewal_requested_at=$1 where id=$2", [requestedAt, subscriptionId]);
  }
  getInvoiceByProviderId(provider: BillingProvider, id: string) {
    return this.one("select * from billing_invoices where provider=$1 and provider_invoice_id=$2 limit 1", [provider, id], invoice);
  }
  getInvoiceById(clinicId: string, id: string) {
    return this.one("select * from billing_invoices where clinic_id=$1 and id=$2 limit 1", [clinicId, id], invoice);
  }
  async listInvoicesBySubscription(subscriptionId: string) {
    const result = await this.db.query<Row>("select * from billing_invoices where subscription_id=$1 order by due_date desc", [subscriptionId]);
    return result.rows.map(invoice);
  }
  async upsertInvoice(input: Parameters<BillingPort["upsertInvoice"]>[0]) {
    const result = await this.db.query<Row>(
      `insert into billing_invoices(clinic_id,subscription_id,provider,provider_invoice_id,provider_subscription_id,status,billing_type,amount_brl,due_date,original_due_date,paid_at,invoice_url,bank_slip_url,transaction_receipt_url,pix_payload,pix_encoded_image)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
       on conflict (provider,provider_invoice_id) do update set status=excluded.status,billing_type=excluded.billing_type,
         amount_brl=excluded.amount_brl,due_date=excluded.due_date,original_due_date=excluded.original_due_date,
         paid_at=excluded.paid_at,invoice_url=excluded.invoice_url,bank_slip_url=excluded.bank_slip_url,
         transaction_receipt_url=excluded.transaction_receipt_url,pix_payload=excluded.pix_payload,pix_encoded_image=excluded.pix_encoded_image
       returning *`,
      [input.clinicId,input.subscriptionId ?? null,input.provider,input.providerInvoiceId,input.providerSubscriptionId ?? null,input.status,input.billingType ?? null,input.amountBrl ?? null,input.dueDate ?? null,input.originalDueDate ?? null,input.paidAt ?? null,input.invoiceUrl ?? null,input.bankSlipUrl ?? null,input.transactionReceiptUrl ?? null,input.pixPayload ?? null,input.pixEncodedImage ?? null]
    );
    return invoice(result.rows[0]);
  }
  async recordBillingEvent(input: Omit<BillingEvent, "id">) {
    const result = await this.db.query<{ id: string }>(
      `insert into billing_events(provider,provider_event_id,event_type,clinic_id,provider_customer_id,provider_subscription_id,provider_invoice_id,external_reference,normalized_status,occurred_at,payload)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       on conflict (provider,provider_event_id) do update set payload=excluded.payload returning id`,
      [input.provider,input.providerEventId,input.eventType,input.clinicId,input.providerCustomerId,input.providerSubscriptionId,input.providerInvoiceId,input.externalReference,input.normalizedStatus,input.occurredAt,input.payload]
    );
    return result.rows[0].id;
  }
  getClinicEntitlements(clinicId: string) {
    return this.one("select * from clinic_entitlements where clinic_id=$1 limit 1", [clinicId], entitlements);
  }
  async upsertClinicEntitlements(input: Parameters<BillingPort["upsertClinicEntitlements"]>[0]) {
    const result = await this.db.query<Row>(
      `insert into clinic_entitlements(clinic_id,plan_key,subscription_id,status,max_doctors,max_secretaries,max_patients)
       values ($1,$2,$3,$4,$5,$6,$7)
       on conflict (clinic_id) do update set plan_key=excluded.plan_key,subscription_id=excluded.subscription_id,
         status=excluded.status,max_doctors=excluded.max_doctors,max_secretaries=excluded.max_secretaries,max_patients=excluded.max_patients
       returning *`,
      [input.clinicId,input.planKey,input.subscriptionId ?? null,input.status,input.maxDoctors,input.maxSecretaries,input.maxPatients]
    );
    return entitlements(result.rows[0]);
  }
}
