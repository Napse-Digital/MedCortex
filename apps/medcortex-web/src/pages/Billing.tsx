import BillingCardForm, {
  type BillingCardFormValues,
} from "@/components/billing/BillingCardForm";
import BillingScreen from "@/components/billing/BillingScreen";
import { useAuth } from "@/contexts/AuthContext";
import { appEntryGateQueryKeys } from "@/hooks/useAppEntryGate";
import { settingsQueryKeys, useSettingsPageData } from "@/hooks/useSettingsPageData";
import { navigateToAppPath } from "@/lib/appOrigin";
import {
  cancelClinicSubscriptionRenewal,
  createClinicSubscription,
  getClinicPaymentArtifacts,
  getClinicPayments,
  updateClinicPayment,
  updateClinicSubscriptionPaymentMethod,
  type BillingInvoice,
  type BillingType,
} from "@/lib/billingApi";
import { updateClinicPlan } from "@/lib/teamApi";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, CreditCard, ExternalLink, Landmark, Loader2, QrCode, RefreshCcw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

function normalizePlanKey(value: string | null | undefined) {
  const normalized = String(value || "").trim().toLowerCase();
  if (normalized === "essential") return "essencial";
  return normalized;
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

function formatCurrency(value: number | null | undefined) {
  const amount = typeof value === "number" ? value : Number(value || 0);
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number.isFinite(amount) ? amount : 0);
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

function buildSubscriptionInput(
  planId: string,
  values: BillingCardFormValues
) {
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

function buildPaymentMethodInput(values: BillingCardFormValues) {
  const { expiryMonth, expiryYear } = splitExpiry(values.expiry);

  return {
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

function paymentStatusLabel(status: BillingInvoice["status"]) {
  if (status === "paid") return "Pago";
  if (status === "pending") return "Pendente";
  if (status === "overdue") return "Vencida";
  if (status === "refunded") return "Estornada";
  if (status === "in_review") return "Em análise";
  if (status === "canceled") return "Cancelada";
  return status;
}

function paymentStatusTone(status: BillingInvoice["status"]) {
  if (status === "paid") return "bg-[#E8F5ED] text-[#118C5F] border-[#118C5F]/20";
  if (status === "pending" || status === "in_review") {
    return "bg-[#FFF7DB] text-[#8A5A00] border-[#E9B949]/30";
  }
  if (status === "overdue" || status === "canceled") {
    return "bg-[#FFF1F1] text-[#C73A3A] border-[#F2C0C0]";
  }
  return "bg-[var(--cc-theme-card)] text-[var(--cc-theme-muted)] border-[color:var(--cc-theme-card-border)]";
}

function billingTypeLabel(value: BillingType | null | undefined) {
  if (value === "CREDIT_CARD") return "Cartão";
  if (value === "PIX") return "Pix";
  if (value === "BOLETO") return "Boleto";
  return "Não definido";
}

const PAYMENT_OPTIONS: BillingType[] = ["CREDIT_CARD", "PIX", "BOLETO"];

export default function Billing() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const settingsPage = useSettingsPageData({
    userId: user?.id || null,
    viewerEmail: String(user?.email || "").trim(),
    viewerFullName:
      String((user as any)?.user_metadata?.full_name || "").trim() || null,
  });

  const clinicId = settingsPage.clinicId;
  const settingsData = settingsPage.data;
  const [selectedPlanKey, setSelectedPlanKey] = useState("");
  const [screenError, setScreenError] = useState<string | null>(null);
  const [selectedPaymentId, setSelectedPaymentId] = useState<string | null>(null);
  const [showCardForm, setShowCardForm] = useState(false);
  const [paymentDrafts, setPaymentDrafts] = useState<
    Record<string, { billingType: BillingType; dueDate: string }>
  >({});

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const preferredPlan = normalizePlanKey(params.get("plan"));
    if (preferredPlan) {
      setSelectedPlanKey(current => current || preferredPlan);
    }
  }, []);

  useEffect(() => {
    if (!settingsData?.billingPaymentMethodSummary) {
      setShowCardForm(true);
    }
  }, [settingsData?.billingPaymentMethodSummary]);

  const subscription = settingsData?.billingState?.subscription || null;
  const effectiveSelectedPlanKey =
    selectedPlanKey || settingsData?.desiredPlanKey || "";

  const paymentsQuery = useQuery({
    queryKey: ["billing", "payments", clinicId],
    queryFn: async () => {
      if (!clinicId) return { payments: [] as BillingInvoice[] };
      return getClinicPayments(clinicId, { limit: 50, offset: 0 });
    },
    enabled: Boolean(clinicId),
    staleTime: 30_000,
  });

  const artifactsQuery = useQuery({
    queryKey: ["billing", "artifacts", clinicId, selectedPaymentId],
    queryFn: async () => {
      if (!clinicId || !selectedPaymentId) {
        return null;
      }
      return getClinicPaymentArtifacts(clinicId, selectedPaymentId);
    },
    enabled: Boolean(clinicId && selectedPaymentId),
    staleTime: 30_000,
  });

  const invalidateBilling = async () => {
    if (!clinicId) return;
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: settingsQueryKeys.clinicBase(clinicId),
      }),
      queryClient.invalidateQueries({
        queryKey: settingsQueryKeys.subscription(clinicId),
      }),
      queryClient.invalidateQueries({
        queryKey: ["billing", "payments", clinicId],
      }),
      queryClient.invalidateQueries({
        queryKey: appEntryGateQueryKeys.entryGate(user?.id || ""),
      }),
    ]);
  };

  const saveDesiredPlanMutation = useMutation({
    mutationFn: async () => {
      if (!clinicId || !settingsData) {
        throw new Error("Não foi possível identificar a clínica.");
      }

      const nextPlan =
        settingsData.planOptions.find(
          plan =>
            normalizePlanKey(plan.name) ===
            normalizePlanKey(effectiveSelectedPlanKey)
        ) || null;

      if (!nextPlan) {
        throw new Error("Escolha um plano válido para continuar.");
      }

      return updateClinicPlan(clinicId, nextPlan.id);
    },
    onSuccess: async () => {
      setScreenError(null);
      toast.success("Plano desejado atualizado.");
      await invalidateBilling();
    },
    onError: error => {
      setScreenError(
        error instanceof Error
          ? error.message
          : "Não foi possível atualizar o plano agora."
      );
    },
  });

  const startSubscriptionMutation = useMutation({
    mutationFn: async (values: BillingCardFormValues) => {
      if (!clinicId || !settingsData) {
        throw new Error("Não foi possível identificar a clínica.");
      }

      const nextPlan =
        settingsData.planOptions.find(
          plan =>
            normalizePlanKey(plan.name) ===
            normalizePlanKey(effectiveSelectedPlanKey)
        ) || null;

      if (!nextPlan) {
        throw new Error("Escolha um plano válido para continuar.");
      }

      return createClinicSubscription(
        clinicId,
        buildSubscriptionInput(nextPlan.id, values)
      );
    },
    onSuccess: async () => {
      setScreenError(null);
      setShowCardForm(false);
      toast.success("Assinatura iniciada com trial ativo.");
      await invalidateBilling();
    },
    onError: error => {
      setScreenError(
        error instanceof Error
          ? error.message
          : "Não foi possível iniciar a assinatura agora."
      );
    },
  });

  const updateCardMutation = useMutation({
    mutationFn: async (values: BillingCardFormValues) => {
      if (!clinicId || !subscription?.id) {
        throw new Error("Não foi possível localizar a assinatura.");
      }

      return updateClinicSubscriptionPaymentMethod(
        clinicId,
        subscription.id,
        buildPaymentMethodInput(values)
      );
    },
    onSuccess: async () => {
      setScreenError(null);
      setShowCardForm(false);
      toast.success("Cartão atualizado com sucesso.");
      await invalidateBilling();
    },
    onError: error => {
      setScreenError(
        error instanceof Error
          ? error.message
          : "Não foi possível atualizar o cartão agora."
      );
    },
  });

  const cancelRenewalMutation = useMutation({
    mutationFn: async () => {
      if (!clinicId || !subscription?.id) {
        throw new Error("Não há assinatura recorrente ativa para cancelar.");
      }
      return cancelClinicSubscriptionRenewal(clinicId, subscription.id);
    },
    onSuccess: async () => {
      setScreenError(null);
      toast.success("Pedido de cancelamento da renovação registrado.");
      await invalidateBilling();
    },
    onError: error => {
      setScreenError(
        error instanceof Error
          ? error.message
          : "Não foi possível cancelar a renovação agora."
      );
    },
  });

  const updatePaymentMutation = useMutation({
    mutationFn: async ({
      paymentId,
      billingType,
      dueDate,
    }: {
      paymentId: string;
      billingType: BillingType;
      dueDate: string;
    }) => {
      if (!clinicId) {
        throw new Error("Não foi possível identificar a clínica.");
      }

      return updateClinicPayment(clinicId, paymentId, {
        billingType,
        dueDate: dueDate || null,
      });
    },
    onSuccess: async (_, variables) => {
      setScreenError(null);
      toast.success("Cobrança atualizada.");
      setSelectedPaymentId(variables.paymentId);
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["billing", "payments", clinicId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["billing", "artifacts", clinicId, variables.paymentId],
        }),
      ]);
    },
    onError: error => {
      setScreenError(
        error instanceof Error
          ? error.message
          : "Não foi possível atualizar a cobrança."
      );
    },
  });

  const trialEndsAt =
    settingsData?.billingState?.trial?.endsAt ||
    settingsData?.billingState?.subscription?.trialEndsAt ||
    null;
  const nextChargeAt =
    settingsData?.billingState?.trial?.nextChargeAt ||
    settingsData?.billingState?.subscription?.nextDueDate ||
    null;

  const payments = paymentsQuery.data?.payments || [];

  const formInitialValues = useMemo(() => {
    if (!settingsData) return {};
    return {
      ...settingsData.billingPrefill,
    };
  }, [settingsData]);

  if (settingsPage.isInitialLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-[var(--cc-theme-fg)]">
        <div className="cc-glass-card rounded-3xl px-6 py-8">Carregando billing...</div>
      </div>
    );
  }

  if (!settingsData || !clinicId) {
    return (
      <div className="min-h-screen flex items-center justify-center text-[var(--cc-theme-fg)]">
        <div className="cc-glass-card rounded-3xl px-6 py-8">
          Não foi possível carregar a assinatura da clínica.
        </div>
      </div>
    );
  }

  const sideContent = (
    <div className="space-y-4">
      {!subscription || showCardForm ? (
        <BillingCardForm
          title={
            subscription?.id ? "Trocar cartão da assinatura" : "Ativar assinatura"
          }
          description={
            subscription?.id
              ? "O novo cartão será salvo na assinatura e aplicado às próximas cobranças."
              : "O cartão é salvo agora e a primeira cobrança só vence no fim do trial."
          }
          submitLabel={
            subscription?.id ? "Salvar novo cartão" : "Ativar trial com cartão"
          }
          submitting={
            startSubscriptionMutation.isPending || updateCardMutation.isPending
          }
          initialValues={formInitialValues}
          submitError={screenError}
          onSubmit={async values => {
            setScreenError(null);
            if (subscription?.id) {
              await updateCardMutation.mutateAsync(values);
              return;
            }
            await startSubscriptionMutation.mutateAsync(values);
          }}
        />
      ) : (
        <>
          <div className="rounded-3xl border border-[color:var(--cc-theme-card-border)] bg-[var(--cc-theme-card)] p-5 space-y-3">
            <p className="text-[10px] uppercase tracking-[0.18em] text-[var(--cc-theme-muted)] font-['Space_Grotesk'] font-800">
              Ações da assinatura
            </p>
            <button
              type="button"
              onClick={() => {
                setScreenError(null);
                void saveDesiredPlanMutation.mutateAsync();
              }}
              disabled={!settingsData.canManagePlan || saveDesiredPlanMutation.isPending}
              className="h-12 w-full rounded-2xl bg-[var(--cc-theme-action-bg)] text-[var(--cc-theme-action-fg)] font-['Syne'] font-800 hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saveDesiredPlanMutation.isPending
                ? "Salvando..."
                : "Salvar plano desejado"}
            </button>
            <button
              type="button"
              onClick={() => setShowCardForm(true)}
              className="h-12 w-full rounded-2xl border border-[color:var(--cc-theme-card-border)] bg-[var(--cc-theme-card-solid)] text-[var(--cc-theme-fg)] font-['Space_Grotesk'] font-800 hover:bg-[var(--cc-theme-accent-soft)] transition-colors"
            >
              Trocar cartão
            </button>
            <button
              type="button"
              onClick={() => {
                setScreenError(null);
                void cancelRenewalMutation.mutateAsync();
              }}
              disabled={!subscription?.id || cancelRenewalMutation.isPending}
              className="h-12 w-full rounded-2xl border border-[color:var(--cc-theme-card-border)] bg-[var(--cc-theme-card)] text-[var(--cc-theme-fg)] font-['Space_Grotesk'] font-800 hover:bg-[var(--cc-theme-accent-soft)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {cancelRenewalMutation.isPending
                ? "Cancelando..."
                : "Cancelar renovação"}
            </button>
          </div>

          {!settingsData.canManagePlan && settingsData.managePlanHint ? (
            <p className="text-[12px] text-[var(--cc-theme-muted)] font-['Space_Grotesk'] font-600">
              {settingsData.managePlanHint}
            </p>
          ) : null}
        </>
      )}
    </div>
  );

  const bottomContent = (
    <section className="cc-glass-card rounded-[2rem] p-7 md:p-8 space-y-5">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-[11px] font-900 uppercase tracking-[0.22em] text-[var(--cc-theme-muted)] font-['Space_Grotesk']">
            Cobranças
          </p>
          <h2 className="mt-2 text-2xl font-900 font-['Syne'] tracking-tight">
            Histórico da assinatura
          </h2>
        </div>
        <button
          type="button"
          onClick={() => void paymentsQuery.refetch()}
          className="inline-flex items-center gap-2 rounded-2xl border border-[color:var(--cc-theme-card-border)] bg-[var(--cc-theme-card)] px-4 py-3 text-[12px] font-['Space_Grotesk'] font-900 text-[var(--cc-theme-fg)] hover:bg-[var(--cc-theme-accent-soft)] transition-colors"
        >
          <RefreshCcw className="size-4" strokeWidth={2.4} />
          Atualizar cobranças
        </button>
      </div>

      {paymentsQuery.isLoading ? (
        <div className="rounded-3xl border border-[color:var(--cc-theme-card-border)] bg-[var(--cc-theme-card)] px-5 py-6 text-[13px] text-[var(--cc-theme-muted)] font-['Space_Grotesk'] font-700">
          Carregando cobranças...
        </div>
      ) : payments.length ? (
        <div className="space-y-4">
          {payments.map(payment => {
            const currentDraft = paymentDrafts[payment.id] || {
              billingType: payment.billingType || "PIX",
              dueDate: String(payment.dueDate || "").slice(0, 10),
            };
            const isSelected = selectedPaymentId === payment.id;
            const canChangePayment =
              payment.status === "pending" || payment.status === "overdue";

            return (
              <div
                key={payment.id}
                className="rounded-3xl border border-[color:var(--cc-theme-card-border)] bg-[var(--cc-theme-card)] p-5"
              >
                <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                  <div>
                    <div className="flex items-center gap-3 flex-wrap">
                      <p className="text-lg font-900 font-['Syne'] text-[var(--cc-theme-fg)]">
                        {formatCurrency(payment.amountBrl)}
                      </p>
                      <span
                        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-900 uppercase tracking-[0.14em] font-['Space_Grotesk'] ${paymentStatusTone(
                          payment.status
                        )}`}
                      >
                        {paymentStatusLabel(payment.status)}
                      </span>
                    </div>
                    <p className="mt-2 text-[13px] text-[var(--cc-theme-muted)] font-['Space_Grotesk'] font-600">
                      Vence em {formatShortDate(payment.dueDate) || "data não informada"} •{" "}
                      {billingTypeLabel(payment.billingType)}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {payment.invoiceUrl ? (
                      <a
                        href={payment.invoiceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 rounded-2xl border border-[color:var(--cc-theme-card-border)] bg-[var(--cc-theme-card-solid)] px-4 py-2 text-[12px] font-['Space_Grotesk'] font-800 text-[var(--cc-theme-fg)] hover:bg-[var(--cc-theme-accent-soft)] transition-colors"
                      >
                        <ExternalLink className="size-4" strokeWidth={2.4} />
                        Abrir fatura
                      </a>
                    ) : null}
                    {payment.bankSlipUrl ? (
                      <a
                        href={payment.bankSlipUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 rounded-2xl border border-[color:var(--cc-theme-card-border)] bg-[var(--cc-theme-card-solid)] px-4 py-2 text-[12px] font-['Space_Grotesk'] font-800 text-[var(--cc-theme-fg)] hover:bg-[var(--cc-theme-accent-soft)] transition-colors"
                      >
                        <Landmark className="size-4" strokeWidth={2.4} />
                        Segunda via
                      </a>
                    ) : null}
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedPaymentId(current =>
                          current === payment.id ? null : payment.id
                        )
                      }
                      className="inline-flex items-center gap-2 rounded-2xl border border-[color:var(--cc-theme-card-border)] bg-[var(--cc-theme-card-solid)] px-4 py-2 text-[12px] font-['Space_Grotesk'] font-800 text-[var(--cc-theme-fg)] hover:bg-[var(--cc-theme-accent-soft)] transition-colors"
                    >
                      <QrCode className="size-4" strokeWidth={2.4} />
                      Ver artefatos
                    </button>
                  </div>
                </div>

                {canChangePayment ? (
                  <div className="mt-4 rounded-3xl border border-[color:var(--cc-theme-card-border)] bg-[var(--cc-theme-card-solid)] p-4 space-y-3">
                    <p className="text-[11px] uppercase tracking-[0.18em] text-[var(--cc-theme-muted)] font-['Space_Grotesk'] font-800">
                      Alterar cobrança pendente
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-[0.8fr,0.8fr,auto] gap-3">
                      <select
                        value={currentDraft.billingType}
                        onChange={event =>
                          setPaymentDrafts(current => ({
                            ...current,
                            [payment.id]: {
                              ...currentDraft,
                              billingType: event.target.value as BillingType,
                            },
                          }))
                        }
                        className="h-12 rounded-2xl border border-[color:var(--cc-theme-card-border)] bg-[var(--cc-theme-card)] px-4 text-[14px] font-['Space_Grotesk'] font-600 text-[var(--cc-theme-fg)]"
                      >
                        {PAYMENT_OPTIONS.map(option => (
                          <option key={option} value={option}>
                            {billingTypeLabel(option)}
                          </option>
                        ))}
                      </select>
                      <input
                        type="date"
                        value={currentDraft.dueDate}
                        onChange={event =>
                          setPaymentDrafts(current => ({
                            ...current,
                            [payment.id]: {
                              ...currentDraft,
                              dueDate: event.target.value,
                            },
                          }))
                        }
                        className="h-12 rounded-2xl border border-[color:var(--cc-theme-card-border)] bg-[var(--cc-theme-card)] px-4 text-[14px] font-['Space_Grotesk'] font-600 text-[var(--cc-theme-fg)]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setScreenError(null);
                          void updatePaymentMutation.mutateAsync({
                            paymentId: payment.id,
                            billingType: currentDraft.billingType,
                            dueDate: currentDraft.dueDate,
                          });
                        }}
                        disabled={updatePaymentMutation.isPending}
                        className="h-12 rounded-2xl bg-[var(--cc-theme-action-bg)] px-5 text-[var(--cc-theme-action-fg)] font-['Syne'] font-800 hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {updatePaymentMutation.isPending ? "Atualizando..." : "Aplicar"}
                      </button>
                    </div>
                  </div>
                ) : null}

                {isSelected ? (
                  <div className="mt-4 rounded-3xl border border-[color:var(--cc-theme-card-border)] bg-[var(--cc-theme-card-solid)] p-4 space-y-3">
                    {artifactsQuery.isLoading ? (
                      <div className="flex items-center gap-2 text-[13px] text-[var(--cc-theme-muted)] font-['Space_Grotesk'] font-700">
                        <Loader2 className="size-4 animate-spin" strokeWidth={2.4} />
                        Carregando artefatos...
                      </div>
                    ) : artifactsQuery.data?.artifacts ? (
                      <>
                        {artifactsQuery.data.artifacts.pix?.encodedImage ? (
                          <img
                            src={`data:image/png;base64,${artifactsQuery.data.artifacts.pix.encodedImage}`}
                            alt="QR Code Pix"
                            className="w-40 h-40 rounded-2xl border border-[color:var(--cc-theme-card-border)] bg-white p-3"
                          />
                        ) : null}

                        {artifactsQuery.data.artifacts.pix?.payload ? (
                          <div className="space-y-2">
                            <p className="text-[11px] uppercase tracking-[0.18em] text-[var(--cc-theme-muted)] font-['Space_Grotesk'] font-800">
                              Payload Pix
                            </p>
                            <div className="rounded-2xl border border-[color:var(--cc-theme-card-border)] bg-[var(--cc-theme-card)] px-4 py-3 text-[12px] break-all font-['Space_Grotesk'] font-600 text-[var(--cc-theme-fg)]">
                              {artifactsQuery.data.artifacts.pix.payload}
                            </div>
                            <button
                              type="button"
                              onClick={async () => {
                                await navigator.clipboard.writeText(
                                  artifactsQuery.data?.artifacts.pix?.payload || ""
                                );
                                toast.success("Payload Pix copiado.");
                              }}
                              className="inline-flex items-center gap-2 rounded-2xl border border-[color:var(--cc-theme-card-border)] bg-[var(--cc-theme-card)] px-4 py-2 text-[12px] font-['Space_Grotesk'] font-800 text-[var(--cc-theme-fg)] hover:bg-[var(--cc-theme-accent-soft)] transition-colors"
                            >
                              <Copy className="size-4" strokeWidth={2.4} />
                              Copiar Pix
                            </button>
                          </div>
                        ) : null}

                        <div className="flex flex-wrap gap-2">
                          {artifactsQuery.data.artifacts.invoiceUrl ? (
                            <a
                              href={artifactsQuery.data.artifacts.invoiceUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-2 rounded-2xl border border-[color:var(--cc-theme-card-border)] bg-[var(--cc-theme-card)] px-4 py-2 text-[12px] font-['Space_Grotesk'] font-800 text-[var(--cc-theme-fg)] hover:bg-[var(--cc-theme-accent-soft)] transition-colors"
                            >
                              <ExternalLink className="size-4" strokeWidth={2.4} />
                              Abrir fatura
                            </a>
                          ) : null}
                          {artifactsQuery.data.artifacts.bankSlipUrl ? (
                            <a
                              href={artifactsQuery.data.artifacts.bankSlipUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-2 rounded-2xl border border-[color:var(--cc-theme-card-border)] bg-[var(--cc-theme-card)] px-4 py-2 text-[12px] font-['Space_Grotesk'] font-800 text-[var(--cc-theme-fg)] hover:bg-[var(--cc-theme-accent-soft)] transition-colors"
                            >
                              <Landmark className="size-4" strokeWidth={2.4} />
                              Segunda via do boleto
                            </a>
                          ) : null}
                          {artifactsQuery.data.artifacts.transactionReceiptUrl ? (
                            <a
                              href={artifactsQuery.data.artifacts.transactionReceiptUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-2 rounded-2xl border border-[color:var(--cc-theme-card-border)] bg-[var(--cc-theme-card)] px-4 py-2 text-[12px] font-['Space_Grotesk'] font-800 text-[var(--cc-theme-fg)] hover:bg-[var(--cc-theme-accent-soft)] transition-colors"
                            >
                              <CreditCard className="size-4" strokeWidth={2.4} />
                              Comprovante
                            </a>
                          ) : null}
                        </div>
                      </>
                    ) : (
                      <p className="text-[13px] text-[var(--cc-theme-muted)] font-['Space_Grotesk'] font-700">
                        Não foi possível carregar os artefatos desta cobrança agora.
                      </p>
                    )}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-3xl border border-[color:var(--cc-theme-card-border)] bg-[var(--cc-theme-card)] px-5 py-6 text-[13px] text-[var(--cc-theme-muted)] font-['Space_Grotesk'] font-700">
          Nenhuma cobrança encontrada para esta assinatura ainda.
        </div>
      )}
    </section>
  );

  return (
    <BillingScreen
      mode="settings"
      clinicName={settingsData.clinicName}
      desiredPlanKey={settingsData.desiredPlanKey}
      activePlanKey={
        settingsData.billingState?.entitlements?.planKey ||
        subscription?.desiredPlanKey ||
        settingsData.desiredPlanKey
      }
      planOptions={settingsData.planOptions}
      selectedPlanKey={effectiveSelectedPlanKey}
      onSelectPlan={setSelectedPlanKey}
      trialEndsAt={trialEndsAt}
      nextChargeAt={nextChargeAt}
      subscriptionStatus={subscription?.status || null}
      subscriptionSummary={settingsData.subscriptionSummary}
      paymentMethodSummary={settingsData.billingPaymentMethodSummary}
      canChangePlan={settingsData.canManagePlan}
      onBack={() => navigateToAppPath("/configuracoes")}
      error={screenError || settingsPage.loadError}
      sideContent={sideContent}
      bottomContent={bottomContent}
    />
  );
}
