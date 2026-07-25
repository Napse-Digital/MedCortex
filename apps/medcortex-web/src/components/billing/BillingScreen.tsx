import { ArrowLeft, CreditCard, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  BillingPaymentMethodSummary,
  BillingScreenMode,
  BillingSubscriptionStatus,
} from "@/lib/billingApi";
import type { PlanOption } from "@/hooks/useSettingsPageData";
import type { ReactNode } from "react";

function safeNumber(value: unknown) {
  const num = typeof value === "number" ? value : Number(value);
  return Number.isFinite(num) ? num : 0;
}

function normalizePlanKey(value: string | null | undefined) {
  const normalized = String(value || "").trim().toLowerCase();
  if (normalized === "essential") return "essencial";
  return normalized;
}

function toPlanLabel(value: string | null | undefined) {
  const raw = String(value || "").trim();
  const plan = normalizePlanKey(raw);
  if (plan === "professional") return "Plano Professional";
  if (plan === "essencial" || plan === "essential") return "Plano Essencial";
  if (!raw) return "Plano não definido";
  if (/^plano\s+/i.test(raw)) return raw;
  return `Plano ${raw}`;
}

function formatPlanPrice(value: number | null | undefined) {
  const amount = safeNumber(value);
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatPlanLimit(
  value: number | null | undefined,
  singular: string,
  plural: string
) {
  const amount = safeNumber(value);
  if (amount < 0) return "Ilimitado";
  if (amount === 1) return `1 ${singular}`;
  return `${amount} ${plural}`;
}

function formatShortDate(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function statusLabel(
  status: BillingSubscriptionStatus | null,
  trialEndsAt?: string | null
) {
  if (status === "active") return "Ativo";
  if (status === "trialing") return trialEndsAt ? "Trial ativo" : "Trial";
  if (status === "past_due") return "Pagamento pendente";
  if (status === "unpaid") return "Sem pagamento";
  if (status === "canceled") return "Cancelado";
  if (status === "incomplete") return "Em configuração";
  return "Sem assinatura";
}

function statusTone(status: BillingSubscriptionStatus | null) {
  if (status === "active" || status === "trialing") {
    return "bg-[#E8F5ED] text-[#118C5F] border-[#118C5F]/20";
  }
  if (status === "past_due" || status === "unpaid" || status === "incomplete") {
    return "bg-[#FFF7DB] text-[#8A5A00] border-[#E9B949]/30";
  }
  if (status === "canceled") {
    return "bg-[#FFF1F1] text-[#C73A3A] border-[#F2C0C0]";
  }
  return "bg-[var(--cc-theme-card)] text-[var(--cc-theme-muted)] border-[color:var(--cc-theme-card-border)]";
}

function paymentMethodLabel(paymentMethodSummary: BillingPaymentMethodSummary | null) {
  if (!paymentMethodSummary) return "Sem cartão salvo";
  if (paymentMethodSummary.type !== "credit_card") return "Forma de pagamento alternativa";

  const brand = String(paymentMethodSummary.cardBrand || "")
    .trim()
    .toUpperCase();
  const last4 = String(paymentMethodSummary.cardLast4 || "").trim();

  if (brand && last4) return `${brand} final ${last4}`;
  if (last4) return `Cartão final ${last4}`;
  return "Cartão salvo";
}

export type BillingScreenProps = {
  mode: BillingScreenMode;
  clinicName: string;
  desiredPlanKey: string;
  activePlanKey: string;
  planOptions: PlanOption[];
  selectedPlanKey: string;
  onSelectPlan: (planKey: string) => void;
  trialEndsAt: string | null;
  nextChargeAt?: string | null;
  subscriptionStatus: BillingSubscriptionStatus | null;
  subscriptionSummary: string;
  paymentMethodSummary?: BillingPaymentMethodSummary | null;
  canChangePlan: boolean;
  onBack: () => void;
  pageTitle?: string;
  pageSubtitle?: string;
  error?: string | null;
  sideContent: ReactNode;
  bottomContent?: ReactNode;
};

export default function BillingScreen({
  mode,
  clinicName,
  desiredPlanKey,
  activePlanKey,
  planOptions,
  selectedPlanKey,
  onSelectPlan,
  trialEndsAt,
  nextChargeAt,
  subscriptionStatus,
  subscriptionSummary,
  paymentMethodSummary = null,
  canChangePlan,
  onBack,
  pageTitle,
  pageSubtitle,
  error,
  sideContent,
  bottomContent,
}: BillingScreenProps) {
  const activePlan =
    planOptions.find(
      plan => normalizePlanKey(plan.name) === normalizePlanKey(activePlanKey)
    ) ||
    planOptions.find(
      plan => normalizePlanKey(plan.name) === normalizePlanKey(desiredPlanKey)
    ) ||
    planOptions[0] ||
    null;

  const selectedPlan =
    planOptions.find(
      plan => normalizePlanKey(plan.name) === normalizePlanKey(selectedPlanKey)
    ) ||
    activePlan;

  return (
    <div className="min-h-[100dvh] bg-[var(--cc-bg-base)] text-[var(--cc-theme-fg)] overflow-x-hidden">
      <main className="max-w-7xl mx-auto px-5 md:px-10 py-8 md:py-12">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-[12px] uppercase tracking-[0.18em] font-['Space_Grotesk'] font-900 text-[var(--cc-theme-muted)] hover:text-[var(--cc-theme-fg)] transition-colors"
        >
          <ArrowLeft className="size-4" strokeWidth={2.4} />
          Voltar
        </button>

        <section className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 cc-glass-card rounded-[2rem] p-7 md:p-8 relative overflow-hidden">
            <div className="absolute -top-20 -right-16 w-56 h-56 bg-[var(--cc-theme-accent-soft)] rounded-full blur-3xl" />
            <div className="relative z-10">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[11px] font-900 uppercase tracking-[0.28em] text-[var(--cc-theme-accent)] font-['Space_Grotesk']">
                    {mode === "onboarding" ? "Pagamento" : "Assinatura"}
                  </p>
                  <h1 className="mt-3 text-3xl md:text-4xl font-900 font-['Syne'] tracking-tight">
                    {pageTitle ||
                      (mode === "onboarding"
                        ? "Finalize a cobrança do trial"
                        : "Gerencie assinatura e cobrança")}
                  </h1>
                  <p className="mt-3 text-[14px] md:text-[15px] text-[var(--cc-theme-muted)] font-['Space_Grotesk'] font-600 max-w-2xl">
                    {pageSubtitle ||
                      (mode === "onboarding"
                        ? "O cartão é cadastrado agora e a primeira cobrança só vence no fim do trial."
                        : "Revise o plano ativo, ajuste o plano desejado, troque o cartão e acompanhe as cobranças da clínica.")}
                  </p>
                </div>
                <span
                  className={cn(
                    "inline-flex items-center gap-2 px-3 py-2 rounded-full border text-[11px] uppercase tracking-[0.18em] font-['Space_Grotesk'] font-900 shrink-0",
                    statusTone(subscriptionStatus)
                  )}
                >
                  <span className="w-2 h-2 rounded-full bg-current opacity-80" />
                  {statusLabel(subscriptionStatus, trialEndsAt)}
                </span>
              </div>

              <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
                <InfoCard
                  label="Plano ativo"
                  title={toPlanLabel(activePlan?.name || activePlanKey)}
                  description={
                    activePlan
                      ? `${formatPlanPrice(activePlan.price_brl)} / mês`
                      : "Sem cobrança recorrente iniciada"
                  }
                />
                <InfoCard
                  label="Plano desejado"
                  title={toPlanLabel(selectedPlan?.name || desiredPlanKey)}
                  description="A liberação efetiva depende da confirmação do billing."
                />
                <InfoCard
                  label="Trial / cobrança"
                  title={
                    formatShortDate(trialEndsAt) ||
                    formatShortDate(nextChargeAt) ||
                    "Disponível"
                  }
                  description={subscriptionSummary}
                />
              </div>

              <div className="mt-8">
                <div className="flex items-center gap-3">
                  <div className="size-11 rounded-2xl bg-[var(--cc-theme-accent-soft)] border border-[color:var(--cc-theme-card-border)] flex items-center justify-center text-[var(--cc-theme-accent)]">
                    <CreditCard className="size-5" strokeWidth={2.4} />
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.18em] text-[var(--cc-theme-muted)] font-['Space_Grotesk'] font-800">
                      Escolha comercial
                    </p>
                    <p className="text-[20px] font-900 font-['Syne']">Planos da clínica</p>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
                  {planOptions.map(plan => {
                    const planKey = normalizePlanKey(plan.name);
                    const isSelected =
                      normalizePlanKey(selectedPlanKey) === planKey;
                    const isDesired = normalizePlanKey(desiredPlanKey) === planKey;
                    const isActive = normalizePlanKey(activePlanKey) === planKey;

                    return (
                      <button
                        key={plan.id}
                        type="button"
                        onClick={() => {
                          if (!canChangePlan) return;
                          onSelectPlan(planKey);
                        }}
                        disabled={!canChangePlan}
                        className={cn(
                          "text-left rounded-3xl p-6 border transition-all bg-[var(--cc-theme-card)]",
                          canChangePlan && "hover:-translate-y-0.5",
                          isSelected
                            ? "border-[color:var(--cc-theme-accent)] shadow-[0_18px_50px_rgba(35,217,150,0.18)]"
                            : "border-[color:var(--cc-theme-card-border)]"
                        )}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <p className="text-[20px] font-900 font-['Syne']">
                              {toPlanLabel(plan.name)}
                            </p>
                            <p className="mt-2 text-[13px] text-[var(--cc-theme-muted)] font-['Space_Grotesk'] font-600">
                              {formatPlanPrice(plan.price_brl)} / mês
                            </p>
                          </div>
                          <div className="flex flex-col gap-2 items-end">
                            {isSelected ? (
                              <span className="px-3 py-1 rounded-full bg-[var(--cc-theme-accent-soft)] border border-[color:var(--cc-theme-accent)] text-[var(--cc-theme-accent)] text-[11px] font-900 uppercase tracking-[0.14em] font-['Space_Grotesk']">
                                Selecionado
                              </span>
                            ) : null}
                            {isActive ? (
                              <span className="px-3 py-1 rounded-full bg-[#E8F5ED] border border-[#118C5F]/20 text-[#118C5F] text-[11px] font-900 uppercase tracking-[0.14em] font-['Space_Grotesk']">
                                Ativo
                              </span>
                            ) : isDesired ? (
                              <span className="px-3 py-1 rounded-full bg-[var(--cc-theme-card-solid)] border border-[color:var(--cc-theme-card-border)] text-[var(--cc-theme-muted)] text-[11px] font-900 uppercase tracking-[0.14em] font-['Space_Grotesk']">
                                Desejado
                              </span>
                            ) : null}
                          </div>
                        </div>

                        <div className="mt-6 grid grid-cols-3 gap-3">
                          <PlanMetric
                            label="Médicos"
                            value={formatPlanLimit(plan.max_doctors, "médico", "médicos")}
                          />
                          <PlanMetric
                            label="Secretárias"
                            value={formatPlanLimit(plan.max_secretaries, "vaga", "vagas")}
                          />
                          <PlanMetric
                            label="Pacientes"
                            value={formatPlanLimit(plan.max_patients, "paciente", "pacientes")}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {error ? (
                <div className="mt-6 rounded-2xl border border-red-500/25 bg-red-500/10 px-4 py-3 text-red-100 text-[13px] font-['Space_Grotesk'] font-700">
                  {error}
                </div>
              ) : null}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="cc-glass-card rounded-[2rem] p-7 md:p-8">
              <div className="flex items-center gap-3">
                <div className="size-12 rounded-2xl bg-[var(--cc-theme-accent-soft)] border border-[color:var(--cc-theme-card-border)] flex items-center justify-center text-[var(--cc-theme-accent)]">
                  <ShieldCheck className="size-5" strokeWidth={2.4} />
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-[0.18em] text-[var(--cc-theme-muted)] font-['Space_Grotesk'] font-800">
                    Assinatura
                  </p>
                  <p className="text-2xl font-900 font-['Syne']">
                    {clinicName || "Clínica"}
                  </p>
                </div>
              </div>

              <div className="mt-6 space-y-4 text-[14px] font-['Space_Grotesk'] font-600 text-[var(--cc-theme-muted)]">
                <InfoCard
                  label="Estado atual"
                  title={statusLabel(subscriptionStatus, trialEndsAt)}
                  description={subscriptionSummary}
                />
                <InfoCard
                  label="Cartão atual"
                  title={paymentMethodLabel(paymentMethodSummary)}
                  description={
                    paymentMethodSummary?.updatedAt
                      ? `Atualizado em ${formatShortDate(paymentMethodSummary.updatedAt)}`
                      : "Cadastre ou troque o cartão desta assinatura."
                  }
                />
              </div>

              <div className="mt-7">{sideContent}</div>
            </div>
          </div>
        </section>

        {bottomContent ? <section className="mt-6">{bottomContent}</section> : null}
      </main>
    </div>
  );
}

function InfoCard({
  label,
  title,
  description,
}: {
  label: string;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-3xl bg-[var(--cc-theme-card)] border border-[color:var(--cc-theme-card-border)] p-5">
      <p className="text-[10px] uppercase tracking-[0.18em] text-[var(--cc-theme-muted)] font-['Space_Grotesk'] font-800">
        {label}
      </p>
      <p className="mt-3 text-xl font-900 font-['Syne']">{title}</p>
      <p className="mt-2 text-[13px] text-[var(--cc-theme-muted)] font-['Space_Grotesk'] font-600">
        {description}
      </p>
    </div>
  );
}

function PlanMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-[var(--cc-theme-card-solid)] border border-[color:var(--cc-theme-card-border)] p-3">
      <p className="text-[10px] uppercase tracking-[0.18em] text-[var(--cc-theme-muted)] font-['Space_Grotesk'] font-700">
        {label}
      </p>
      <p className="mt-2 text-[14px] font-900 font-['Syne']">{value}</p>
    </div>
  );
}
