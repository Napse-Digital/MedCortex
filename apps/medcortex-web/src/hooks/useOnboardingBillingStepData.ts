import { queryOptions, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import {
  getClinicBillingState,
  type BillingCustomer,
  type BillingPaymentMethodSummary,
  type ClinicBillingState,
} from "@/lib/billingApi";
import { getClinic } from "@/lib/clinicOperationsApi";
import { getClinicPlanOptions, type TeamPlanOption } from "@/lib/teamApi";

type OnboardingBillingClinicBase = {
  id: string;
  clinicName: string;
  clinicPhone: string | null;
  clinicAddress: string | null;
  desiredPlanName: string;
  desiredPlanKey: string;
  onboardingCompletedAt: string | null;
};

export type OnboardingBillingPrefill = {
  name: string;
  holderName: string;
  email: string;
  phone: string;
  taxId: string;
  postalCode: string;
  addressNumber: string;
  addressComplement: string;
};

export type OnboardingBillingStepData = {
  clinicId: string;
  clinicName: string;
  onboardingCompletedAt: string | null;
  desiredPlanKey: string;
  desiredPlanName: string;
  planOptions: TeamPlanOption[];
  billingState: ClinicBillingState | null;
  billingCustomer: BillingCustomer | null;
  billingPaymentMethodSummary: BillingPaymentMethodSummary | null;
  billingPrefill: OnboardingBillingPrefill;
  subscriptionSummary: string;
};

// Fallback local para manter o passo 8 utilizável mesmo se o endpoint de planos falhar.
const DEFAULT_PLAN_OPTIONS: TeamPlanOption[] = [
  {
    id: "essencial",
    name: "essencial",
    price_brl: 397,
    max_doctors: 1,
    max_secretaries: 0,
    max_patients: 500,
  },
  {
    id: "professional",
    name: "professional",
    price_brl: 697,
    max_doctors: 5,
    max_secretaries: 1,
    max_patients: -1,
  },
];

export const onboardingBillingStepQueryKeys = {
  clinicBase: (clinicId: string) =>
    ["onboarding", "billing", "clinicBase", clinicId] as const,
  plans: (clinicId: string) =>
    ["onboarding", "billing", "plans", clinicId] as const,
  subscription: (clinicId: string) =>
    ["onboarding", "billing", "subscription", clinicId] as const,
};

function digitsOnly(value: string | null | undefined) {
  return String(value || "").replace(/\D/g, "");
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

function addDays(value: string | null | undefined, amount: number) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  date.setDate(date.getDate() + amount);
  return date.toISOString();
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

function isFutureDate(value: string | null | undefined) {
  if (!value) return false;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;
  return date.getTime() >= Date.now();
}

function resolveTrialEndsAt({
  trialEndsAt,
  onboardingCompletedAt,
}: {
  trialEndsAt?: string | null;
  onboardingCompletedAt?: string | null;
}) {
  if (formatShortDate(trialEndsAt)) return trialEndsAt || null;
  return addDays(onboardingCompletedAt, 14);
}

function isCancelledSubscriptionStatus(status: string | null | undefined) {
  const normalized = String(status || "").trim().toLowerCase();
  return normalized === "canceled" || normalized === "cancelled";
}

function isInactiveSubscriptionStatus(status: string | null | undefined) {
  const normalized = String(status || "").trim().toLowerCase();
  return [
    "canceled",
    "cancelled",
    "past_due",
    "incomplete",
    "incomplete_expired",
    "unpaid",
    "paused",
  ].includes(normalized);
}

function buildSubscriptionSummary({
  status,
  trialEndsAt,
  nextDueDate,
  currentPeriodEnd,
  cancelledAt,
  onboardingCompletedAt,
}: {
  status?: string | null;
  trialEndsAt?: string | null;
  nextDueDate?: string | null;
  currentPeriodEnd?: string | null;
  cancelledAt?: string | null;
  onboardingCompletedAt?: string | null;
}) {
  const effectiveTrialEndsAt = resolveTrialEndsAt({
    trialEndsAt,
    onboardingCompletedAt,
  });
  const trialDate = formatShortDate(effectiveTrialEndsAt);
  if (trialDate && isFutureDate(effectiveTrialEndsAt)) {
    return `Seu trial expira em ${trialDate}.`;
  }
  if (trialDate) return `Seu trial expirou em ${trialDate}.`;

  const nextChargeDate = formatShortDate(nextDueDate);
  if (nextChargeDate) return `Próxima cobrança em ${nextChargeDate}.`;

  const billingDate = formatShortDate(currentPeriodEnd);
  if (billingDate) return `Seu ciclo atual vai até ${billingDate}.`;

  const cancelledDate = formatShortDate(cancelledAt);
  if (cancelledDate) return `Assinatura cancelada em ${cancelledDate}.`;

  if (isCancelledSubscriptionStatus(status)) return "Assinatura cancelada.";
  if (isInactiveSubscriptionStatus(status)) {
    return "Assinatura inativa no momento.";
  }

  return "";
}

function parseAddressText(address: string | null | undefined) {
  const lines = String(address || "")
    .split(/\r?\n+/)
    .map(line => line.trim())
    .filter(Boolean);

  let line2 = "";
  let line3 = "";

  if (lines.length >= 3) {
    line2 = lines[1] || "";
    line3 = lines.slice(2).join(" ");
  } else if (lines.length === 2) {
    line2 = lines[0] || "";
    line3 = lines[1] || "";
  } else if (lines.length === 1) {
    line2 = lines[0] || "";
  }

  let number = "";
  let complement = "";
  let cep = "";

  if (line2) {
    const parts = line2
      .split(" - ")
      .map(part => part.trim())
      .filter(Boolean);
    const first = parts[0] || "";
    if (first) {
      const index = first.lastIndexOf(",");
      if (index >= 0) number = first.slice(index + 1).trim();
    }

    if (parts.length >= 2) {
      const maybeComplement = parts[1] || "";
      if (
        /(sala|apto|apart|apartamento|conj|conjunto|bloco|andar|casa|fundos|lote|cj)\b/i.test(
          maybeComplement
        )
      ) {
        complement = maybeComplement;
      }
    }
  }

  if (line3) {
    const parts = line3
      .split("•")
      .map(part => part.trim())
      .filter(Boolean);
    const cepDigits = digitsOnly(parts[0] || "");
    if (cepDigits.length >= 8) cep = cepDigits.slice(0, 8);
  }

  return { number, complement, cep };
}

function buildBillingPrefill(args: {
  clinicName: string;
  clinicPhone: string | null;
  clinicAddress: string | null;
  billingCustomer: BillingCustomer | null;
  viewerEmail: string;
  viewerFullName: string | null;
}) {
  const parsedAddress = parseAddressText(args.clinicAddress);
  const customer = args.billingCustomer;

  return {
    name:
      customer?.name ||
      String(args.clinicName || "").trim() ||
      String(args.viewerFullName || "").trim() ||
      "MedCortex",
    holderName:
      customer?.holderName ||
      String(args.viewerFullName || "").trim() ||
      customer?.name ||
      String(args.clinicName || "").trim() ||
      "Responsável financeiro",
    email: customer?.email || String(args.viewerEmail || "").trim() || "",
    phone: customer?.phone || String(args.clinicPhone || "").trim() || "",
    taxId: customer?.taxId || "",
    postalCode: customer?.postalCode || parsedAddress.cep || "",
    addressNumber: customer?.addressNumber || parsedAddress.number || "",
    addressComplement:
      customer?.addressComplement || parsedAddress.complement || "",
  } satisfies OnboardingBillingPrefill;
}

async function fetchOnboardingBillingClinic(
  clinicId: string
): Promise<OnboardingBillingClinicBase> {
  const data = await getClinic(clinicId);
  if (!data) throw new Error("Clínica não encontrada.");

  const desiredPlanKey =
    normalizePlanKey((data as any)?.desired_plan) || "professional";

  return {
    id: String((data as any)?.id || ""),
    clinicName: String((data as any)?.name || "").trim() || "Clínica",
    clinicPhone: String((data as any)?.phone || "").trim() || null,
    clinicAddress: String((data as any)?.address || "").trim() || null,
    desiredPlanKey,
    desiredPlanName: toPlanLabel(desiredPlanKey),
    onboardingCompletedAt:
      String((data as any)?.onboarding_completed_at || "").trim() || null,
  };
}

async function fetchOnboardingBillingPlans(
  clinicId: string
): Promise<TeamPlanOption[]> {
  if (!clinicId) return DEFAULT_PLAN_OPTIONS;

  try {
    const payload = await getClinicPlanOptions(clinicId);
    const plans = (payload.plans || []).filter(plan =>
      String(plan.name || "").trim()
    );
    return plans.length ? plans : DEFAULT_PLAN_OPTIONS;
  } catch (error) {
    // Falha ao carregar planos não deve travar o onboarding; a criação da assinatura ainda valida no backend.
    if (import.meta.env.DEV) {
      console.warn("[useOnboardingBillingStepData] plans load error:", error);
    }
    return DEFAULT_PLAN_OPTIONS;
  }
}

async function fetchOnboardingBillingSubscription(
  clinicId: string
): Promise<ClinicBillingState | null> {
  try {
    return await getClinicBillingState(clinicId);
  } catch (error) {
    // Estado de billing é informativo aqui; se estiver indisponível, o formulário ainda pode seguir.
    if (import.meta.env.DEV) {
      console.warn(
        "[useOnboardingBillingStepData] subscription load error:",
        error
      );
    }
    return null;
  }
}

export function onboardingBillingClinicQueryOptions(clinicId: string) {
  return queryOptions({
    queryKey: onboardingBillingStepQueryKeys.clinicBase(clinicId),
    queryFn: () => fetchOnboardingBillingClinic(clinicId),
    staleTime: 5 * 60 * 1000,
  });
}

export function onboardingBillingPlansQueryOptions(clinicId: string) {
  return queryOptions({
    queryKey: onboardingBillingStepQueryKeys.plans(clinicId),
    queryFn: () => fetchOnboardingBillingPlans(clinicId),
    staleTime: 30 * 60 * 1000,
  });
}

export function onboardingBillingSubscriptionQueryOptions(clinicId: string) {
  return queryOptions({
    queryKey: onboardingBillingStepQueryKeys.subscription(clinicId),
    queryFn: () => fetchOnboardingBillingSubscription(clinicId),
    staleTime: 60 * 1000,
  });
}

export function useOnboardingBillingStepData({
  clinicId,
  viewerEmail,
  viewerFullName,
}: {
  clinicId: string;
  viewerEmail: string;
  viewerFullName: string | null;
}) {
  // O onboarding já conhece a clínica; este hook evita redescoberta via settings/entry gate.
  const normalizedClinicId = String(clinicId || "").trim();

  const clinicBaseQuery = useQuery({
    ...onboardingBillingClinicQueryOptions(normalizedClinicId),
    enabled: Boolean(normalizedClinicId),
  });

  const plansQuery = useQuery({
    ...onboardingBillingPlansQueryOptions(normalizedClinicId),
    enabled: Boolean(normalizedClinicId),
  });

  const subscriptionQuery = useQuery({
    ...onboardingBillingSubscriptionQueryOptions(normalizedClinicId),
    enabled: Boolean(normalizedClinicId),
  });

  const data = useMemo<OnboardingBillingStepData | null>(() => {
    const clinicBase = clinicBaseQuery.data;
    if (!normalizedClinicId || !clinicBase) return null;

    const planOptions = plansQuery.data?.length
      ? plansQuery.data
      : DEFAULT_PLAN_OPTIONS;
    const billingState = subscriptionQuery.data ?? null;
    const subscription = billingState?.subscription ?? null;
    const billingCustomer = billingState?.customer ?? null;
    const billingPaymentMethodSummary =
      billingState?.paymentMethodSummary ?? null;

    return {
      clinicId: normalizedClinicId,
      clinicName: clinicBase.clinicName,
      onboardingCompletedAt: clinicBase.onboardingCompletedAt,
      desiredPlanKey: clinicBase.desiredPlanKey,
      desiredPlanName: clinicBase.desiredPlanName,
      planOptions,
      billingState,
      billingCustomer,
      billingPaymentMethodSummary,
      billingPrefill: buildBillingPrefill({
        clinicName: clinicBase.clinicName,
        clinicPhone: clinicBase.clinicPhone,
        clinicAddress: clinicBase.clinicAddress,
        billingCustomer,
        viewerEmail,
        viewerFullName,
      }),
      subscriptionSummary: buildSubscriptionSummary({
        status: subscription?.status,
        trialEndsAt: subscription?.trialEndsAt,
        nextDueDate: subscription?.nextDueDate,
        currentPeriodEnd: subscription?.currentPeriodEnd,
        cancelledAt: subscription?.cancelledAt,
        onboardingCompletedAt: clinicBase.onboardingCompletedAt,
      }),
    };
  }, [
    clinicBaseQuery.data,
    normalizedClinicId,
    plansQuery.data,
    subscriptionQuery.data,
    viewerEmail,
    viewerFullName,
  ]);

  const loadError = useMemo(() => {
    if (!normalizedClinicId) return "Clínica não informada para o onboarding.";
    if (clinicBaseQuery.error) {
      return "Não foi possível carregar os dados da clínica para cobrança.";
    }
    return null;
  }, [clinicBaseQuery.error, normalizedClinicId]);

  return {
    data,
    loadError,
    isInitialLoading:
      Boolean(normalizedClinicId) &&
      clinicBaseQuery.isLoading &&
      !clinicBaseQuery.data,
    isRefreshing:
      clinicBaseQuery.isFetching ||
      plansQuery.isFetching ||
      subscriptionQuery.isFetching,
    refetch: async () => {
      await Promise.all([
        clinicBaseQuery.refetch(),
        plansQuery.refetch(),
        subscriptionQuery.refetch(),
      ]);
    },
  };
}
