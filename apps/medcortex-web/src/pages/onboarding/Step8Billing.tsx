import BillingCardForm, {
  type BillingCardFormValues,
} from "@/components/billing/BillingCardForm";
import OnboardingHeader from "@/components/onboarding/OnboardingHeader";
import { useAuth } from "@/contexts/AuthContext";
import { appEntryGateQueryKeys } from "@/hooks/useAppEntryGate";
import {
  onboardingBillingStepQueryKeys,
  useOnboardingBillingStepData,
} from "@/hooks/useOnboardingBillingStepData";
import { settingsQueryKeys } from "@/hooks/useSettingsPageData";
import { navigateToAppPath } from "@/lib/appOrigin";
import { createClinicSubscription } from "@/lib/billingApi";
import { updateClinic } from "@/lib/clinicOperationsApi";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Rocket } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

const BILLING_FORM_ID = "onboarding-billing-card-form";

function normalizePlanKey(value: string | null | undefined) {
  const normalized = String(value || "").trim().toLowerCase();
  if (normalized === "essential") return "essencial";
  return normalized;
}

function digitsOnly(value: string) {
  return value.replace(/\D/g, "");
}

function splitExpiry(value: string) {
  const digits = digitsOnly(value);
  return {
    expiryMonth: digits.slice(0, 2),
    expiryYear: digits.slice(2, 6),
  };
}

function toPlanLabel(value: string | null | undefined) {
  const raw = String(value || "").trim();
  const plan = normalizePlanKey(raw);
  if (plan === "professional") return "Plano Professional";
  if (plan === "essencial" || plan === "essential") return "Plano Essencial";
  if (!raw) return "Plano escolhido";
  if (/^plano\s+/i.test(raw)) return raw;
  return `Plano ${raw}`;
}

function buildSubscriptionInput(planId: string, values: BillingCardFormValues) {
  const { expiryMonth, expiryYear } = splitExpiry(values.expiry);

  return {
    planId,
    customer: {
      name: values.name.trim(),
      holderName: values.holderName.trim(),
      email: values.email.trim(),
      phone: values.phone.trim(),
      taxId: values.taxId.trim(),
      postalCode: values.postalCode.trim(),
      addressNumber: values.addressNumber.trim(),
      addressComplement: values.addressComplement?.trim() || null,
    },
    paymentMethod: {
      kind: "credit_card" as const,
      card: {
        holderName: values.holderName.trim(),
        number: values.cardNumber.trim(),
        expiryMonth,
        expiryYear,
        ccv: values.ccv.trim(),
      },
    },
  };
}

async function markOnboardingCompleted(clinicId: string) {
  await updateClinic(clinicId, {
      onboarding_step: 8,
      onboarding_completed_at: new Date().toISOString(),
    });
}

export default function Step8Billing({
  clinicId,
  onBack,
  onDone,
}: {
  clinicId: string;
  onBack: () => void;
  onDone: () => void;
}) {
  const { user, signOut } = useAuth();
  const queryClient = useQueryClient();
  // O passo 8 deve depender só dos dados mínimos de cobrança, não do agregador pesado de settings.
  const billingStep = useOnboardingBillingStepData({
    clinicId,
    viewerEmail: String(user?.email || "").trim(),
    viewerFullName:
      String((user as any)?.user_metadata?.full_name || "").trim() || null,
  });
  const [screenError, setScreenError] = useState<string | null>(null);
  const [takeoffOpen, setTakeoffOpen] = useState(false);

  const billingData = billingStep.data;
  const subscription = billingData?.billingState?.subscription || null;
  const canReuseExistingSubscription = Boolean(
    subscription?.providerSubscriptionId &&
    (subscription.status === "trialing" || subscription.status === "active")
  );

  const invalidateOnboardingState = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: onboardingBillingStepQueryKeys.clinicBase(clinicId),
      }),
      queryClient.invalidateQueries({
        queryKey: onboardingBillingStepQueryKeys.plans(clinicId),
      }),
      queryClient.invalidateQueries({
        queryKey: onboardingBillingStepQueryKeys.subscription(clinicId),
      }),
      queryClient.invalidateQueries({
        queryKey: settingsQueryKeys.clinicBase(clinicId),
      }),
      queryClient.invalidateQueries({
        queryKey: settingsQueryKeys.subscription(clinicId),
      }),
      queryClient.invalidateQueries({
        queryKey: appEntryGateQueryKeys.entryGate(user?.id || ""),
      }),
    ]);
  };

  const completeOnboardingMutation = useMutation({
    mutationFn: async (values?: BillingCardFormValues) => {
      if (!billingData) throw new Error("Não foi possível carregar a clínica.");

      const selectedPlan =
        billingData.planOptions.find(plan => {
          const desired = normalizePlanKey(billingData.desiredPlanKey);
          return (
            normalizePlanKey(plan.name) === desired ||
            normalizePlanKey(plan.id) === desired
          );
        }) || null;

      if (!selectedPlan) {
        throw new Error("Não foi possível identificar o plano escolhido.");
      }

      if (!canReuseExistingSubscription) {
        if (!values) {
          throw new Error("Preencha os dados da assinatura para continuar.");
        }

        await createClinicSubscription(
          clinicId,
          buildSubscriptionInput(selectedPlan.id, values)
        );
      }
    },
    onSuccess: async () => {
      toast.success("Cartão salvo. Confirme para entrar na MedCortex.");
      await invalidateOnboardingState();
      setTakeoffOpen(true);
    },
    onError: error => {
      setScreenError(
        error instanceof Error
          ? error.message
          : "Não foi possível iniciar o trial agora."
      );
    },
  });

  const finishOnboardingMutation = useMutation({
    mutationFn: async () => {
      await markOnboardingCompleted(clinicId);
    },
    onSuccess: async () => {
      toast.success("Bem-vindo à MedCortex.");
      await invalidateOnboardingState();
      setTakeoffOpen(false);
      onDone();
    },
    onError: error => {
      setTakeoffOpen(false);
      setScreenError(
        error instanceof Error
          ? error.message
          : "Não foi possível concluir o onboarding agora."
      );
    },
  });

  const handleSignOut = async () => {
    await signOut();
    navigateToAppPath("/login");
  };

  const formInitialValues = useMemo(() => {
    if (!billingData) return {};
    return {
      ...billingData.billingPrefill,
    };
  }, [billingData]);

  const openTakeoffPrompt = () => {
    setScreenError(null);
    setTakeoffOpen(true);
  };

  const confirmTakeoff = async () => {
    setScreenError(null);
    await finishOnboardingMutation.mutateAsync();
  };

  const isSubmitting =
    completeOnboardingMutation.isPending || finishOnboardingMutation.isPending;
  const loadError = billingStep.loadError;
  const planLabel = toPlanLabel(billingData?.desiredPlanName || billingData?.desiredPlanKey);
  const continueDisabled = !billingData || Boolean(loadError) || isSubmitting;

  return (
    <div className="min-h-[100dvh] bg-[var(--cc-bg-base)] pb-32">
      <OnboardingHeader
        step={8}
        totalSteps={8}
        progress={100}
        onExit={handleSignOut}
      />

      <main className="pt-20 md:pt-24 px-5 pb-10">
        <section className="max-w-3xl mx-auto cc-glass-card rounded-[2rem] p-7 md:p-8">
          <div>
            <p className="text-[11px] font-900 uppercase tracking-[0.28em] text-[var(--cc-theme-accent)] font-['Space_Grotesk']">
              Pagamento
            </p>
            <h1 className="mt-3 text-3xl md:text-4xl font-900 font-['Syne'] tracking-tight text-[var(--cc-theme-fg)]">
              Finalize seu trial
            </h1>
            <p className="mt-3 text-[14px] md:text-[15px] text-[var(--cc-theme-muted)] font-['Space_Grotesk'] font-600">
              Plano escolhido: <strong>{planLabel}</strong>. Você pode
              cadastrar o cartão agora ou continuar sem cartão e finalizar a
              cobrança depois dentro do app.
            </p>
          </div>

          {!billingData ? (
            <div className="mt-8 rounded-3xl bg-[var(--cc-theme-card)] border border-[color:var(--cc-theme-card-border)] p-6 text-[14px] font-['Space_Grotesk'] font-700 text-[var(--cc-theme-muted)]">
              {loadError ? (
                <div className="space-y-5">
                  <div>
                    <p className="font-['Syne'] font-800 text-[18px] text-[var(--cc-theme-fg)]">
                      Não foi possível carregar a cobrança.
                    </p>
                    <p className="mt-2">{loadError}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void billingStep.refetch()}
                    className="h-12 rounded-2xl bg-[var(--cc-theme-action-bg)] px-5 text-[var(--cc-theme-action-fg)] font-['Syne'] font-800 hover:brightness-110 transition-all"
                  >
                    Tentar novamente
                  </button>
                </div>
              ) : (
                "Carregando cobrança..."
              )}
            </div>
          ) : canReuseExistingSubscription ? (
            <div className="mt-8 rounded-3xl border border-[#118C5F]/20 bg-[#E8F5ED] px-5 py-4 text-[#0D5A39]">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="size-5 mt-0.5" strokeWidth={2.4} />
                <div>
                  <p className="font-['Syne'] font-800 text-[15px]">
                    Assinatura já configurada
                  </p>
                  <p className="mt-2 text-[13px] font-['Space_Grotesk'] font-700">
                    Esta clínica já possui uma assinatura ativa ou em trial.
                    Continue para entrar no app.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-8">
              <BillingCardForm
                formId={BILLING_FORM_ID}
                title="Cadastrar cartão para o trial"
                description="Opcional: deixe o cartão pronto para a assinatura. Se preferir, use o botão Continuar no rodapé e conclua essa parte depois."
                submitLabel="Salvar cartão"
                submitting={completeOnboardingMutation.isPending}
                initialValues={formInitialValues}
                submitError={screenError}
                onSubmit={async values => {
                  setScreenError(null);
                  await completeOnboardingMutation.mutateAsync(values);
                }}
              />
            </div>
          )}

          {screenError && canReuseExistingSubscription ? (
            <div className="mt-6 rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-[12px] font-['Space_Grotesk'] font-700 text-red-100">
              {screenError}
            </div>
          ) : null}
        </section>
      </main>

      <footer className="fixed bottom-0 inset-x-0 h-24 md:h-28 bg-[#062B1D]/95 backdrop-blur-xl border-t border-white/10 flex justify-between items-center px-5 md:px-12 z-40">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-3 text-white/70 font-800 text-[11px] md:text-xs uppercase tracking-[0.2em] hover:text-white transition-all font-['Space_Grotesk']"
        >
          <span aria-hidden>←</span>
          <span>Voltar</span>
        </button>

        <button
          type="button"
          onClick={openTakeoffPrompt}
          disabled={continueDisabled}
          className="bg-white text-[#062B1D] h-14 md:h-16 px-8 md:px-12 rounded-2xl shadow-[0_20px_40px_-10px_rgba(0,0,0,0.32)] font-['Syne'] font-800 text-xs md:text-sm uppercase tracking-[0.2em] hover:bg-white/90 transition-all disabled:opacity-60 disabled:cursor-not-allowed active:scale-[0.98] flex items-center gap-4"
        >
          <span>{isSubmitting ? "Processando..." : "Continuar"}</span>
          <span className="text-[#23D996]" aria-hidden>
            →
          </span>
        </button>
      </footer>

      <AnimatePresence>
        {takeoffOpen ? (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#00140D]/70 px-5 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.97 }}
              transition={{ type: "spring", damping: 24, stiffness: 260 }}
              className="w-full max-w-lg rounded-[2rem] bg-white p-7 md:p-9 text-[#062B1D] shadow-[0_30px_90px_-30px_rgba(0,0,0,0.55)] border border-[#025940]/10"
            >
              <div className="flex items-start gap-4">
                <div className="h-12 w-12 rounded-2xl bg-[#E8F5ED] text-[#118C5F] flex items-center justify-center border border-[#118C5F]/15">
                  <Rocket className="h-6 w-6" strokeWidth={2.4} />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-900 uppercase tracking-[0.24em] text-[#118C5F] font-['Space_Grotesk']">
                    Pronto para a decolagem
                  </p>
                  <h3 className="mt-2 text-2xl md:text-3xl font-900 tracking-tight font-['Syne']">
                    A inteligência da sua clínica está a um clique de distância.
                  </h3>
                  <p className="mt-3 text-sm md:text-[15px] leading-relaxed text-[#3F4944] font-['Space_Grotesk'] font-600">
                    Seja bem-vindo, comece a usar agora mesmo.
                  </p>
                </div>
              </div>

              <div className="mt-7 flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setTakeoffOpen(false)}
                  disabled={finishOnboardingMutation.isPending}
                  className="h-12 rounded-2xl px-5 text-[#062B1D]/65 font-['Space_Grotesk'] font-900 text-[11px] uppercase tracking-[0.2em] hover:text-[#062B1D] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Voltar
                </button>
                <button
                  type="button"
                  onClick={() => void confirmTakeoff()}
                  disabled={finishOnboardingMutation.isPending}
                  className="h-12 rounded-2xl bg-[#062B1D] px-6 text-white font-['Syne'] font-800 text-xs uppercase tracking-[0.18em] hover:bg-[#0B3A27] disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                >
                  {finishOnboardingMutation.isPending
                    ? "Finalizando..."
                    : "Decolar"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
