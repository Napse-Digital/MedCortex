import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import type { ReactNode } from "react";

const INPUT_CLASS =
  "h-12 w-full rounded-2xl border border-[color:var(--cc-theme-card-border)] bg-[var(--cc-theme-card)] px-4 text-[14px] font-['Space_Grotesk'] font-600 text-[var(--cc-theme-fg)] outline-none transition-all focus:ring-2 focus:ring-[color:var(--cc-theme-accent)]";

const schema = z.object({
  name: z.string().trim().min(1, "Informe o nome da clínica ou razão social."),
  holderName: z.string().trim().min(1, "Informe o titular financeiro."),
  email: z.string().trim().email("Informe um e-mail válido."),
  phone: z.string().trim().min(10, "Informe um telefone válido."),
  taxId: z.string().trim().min(11, "Informe um CPF ou CNPJ válido."),
  postalCode: z.string().trim().min(8, "Informe um CEP válido."),
  addressNumber: z.string().trim().min(1, "Informe o número do endereço."),
  addressComplement: z.string().trim().optional(),
  cardNumber: z.string().trim().min(13, "Informe um cartão válido."),
  expiry: z.string().trim().min(5, "Informe a validade."),
  ccv: z.string().trim().min(3, "Informe o CVV."),
});

export type BillingCardFormValues = z.infer<typeof schema>;

export type BillingCardFormProps = {
  formId?: string;
  title: string;
  description: string;
  submitLabel: string;
  submitting: boolean;
  disabled?: boolean;
  hideSubmitButton?: boolean;
  initialValues: Partial<BillingCardFormValues>;
  submitError?: string | null;
  onSubmit: (values: BillingCardFormValues) => Promise<void> | void;
};

function digitsOnly(value: string) {
  return value.replace(/\D/g, "");
}

function maskTaxId(value: string) {
  const digits = digitsOnly(value).slice(0, 14);
  if (digits.length <= 11) {
    return digits
      .replace(/^(\d{3})(\d)/, "$1.$2")
      .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
      .replace(/\.(\d{3})(\d)/, ".$1-$2");
  }

  return digits
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2");
}

function maskPhone(value: string) {
  const digits = digitsOnly(value).slice(0, 11);
  if (digits.length <= 10) {
    return digits
      .replace(/^(\d{2})(\d)/, "($1) $2")
      .replace(/(\d{4})(\d)/, "$1-$2");
  }

  return digits
    .replace(/^(\d{2})(\d)/, "($1) $2")
    .replace(/(\d{5})(\d)/, "$1-$2");
}

function maskCep(value: string) {
  const digits = digitsOnly(value).slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

function maskCardNumber(value: string) {
  const digits = digitsOnly(value).slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, "$1 ").trim();
}

function maskExpiry(value: string) {
  const digits = digitsOnly(value).slice(0, 6);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

function maskCvv(value: string) {
  return digitsOnly(value).slice(0, 4);
}

function toDefaultValues(
  initialValues: Partial<BillingCardFormValues>
): BillingCardFormValues {
  return {
    name: initialValues.name || "",
    holderName: initialValues.holderName || "",
    email: initialValues.email || "",
    phone: initialValues.phone || "",
    taxId: initialValues.taxId || "",
    postalCode: initialValues.postalCode || "",
    addressNumber: initialValues.addressNumber || "",
    addressComplement: initialValues.addressComplement || "",
    cardNumber: initialValues.cardNumber || "",
    expiry: initialValues.expiry || "",
    ccv: initialValues.ccv || "",
  };
}

export default function BillingCardForm({
  formId,
  title,
  description,
  submitLabel,
  submitting,
  disabled = false,
  hideSubmitButton = false,
  initialValues,
  submitError,
  onSubmit,
}: BillingCardFormProps) {
  const form = useForm<BillingCardFormValues>({
    resolver: zodResolver(schema),
    defaultValues: toDefaultValues(initialValues),
  });

  useEffect(() => {
    form.reset(toDefaultValues(initialValues));
  }, [form, initialValues]);

  const fieldError = (name: keyof BillingCardFormValues) =>
    form.formState.errors[name]?.message || null;

  return (
    <form
      id={formId}
      className="space-y-5"
      onSubmit={form.handleSubmit(async values => {
        await onSubmit(values);
      })}
    >
      <div>
        <p className="text-[11px] font-900 uppercase tracking-[0.2em] text-[var(--cc-theme-muted)] font-['Space_Grotesk']">
          Cartão e cobrança
        </p>
        <h3 className="mt-2 text-2xl font-900 font-['Syne'] tracking-tight text-[var(--cc-theme-fg)]">
          {title}
        </h3>
        <p className="mt-2 text-[13px] text-[var(--cc-theme-muted)] font-['Space_Grotesk'] font-600">
          {description}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Field
          label="Clínica / Razão social"
          error={fieldError("name")}
          input={
            <input
              {...form.register("name")}
              className={INPUT_CLASS}
              disabled={disabled || submitting}
              placeholder="Nome da clínica"
            />
          }
        />
        <Field
          label="Titular financeiro"
          error={fieldError("holderName")}
          input={
            <input
              {...form.register("holderName")}
              className={INPUT_CLASS}
              disabled={disabled || submitting}
              placeholder="Nome impresso no cartão"
              autoComplete="cc-name"
            />
          }
        />
        <Field
          label="E-mail"
          error={fieldError("email")}
          input={
            <input
              {...form.register("email")}
              className={INPUT_CLASS}
              disabled={disabled || submitting}
              placeholder="financeiro@clinica.com.br"
              type="email"
              autoComplete="email"
            />
          }
        />
        <Field
          label="Telefone"
          error={fieldError("phone")}
          input={
            <input
              {...form.register("phone", {
                onChange: event => {
                  event.target.value = maskPhone(event.target.value);
                },
              })}
              className={INPUT_CLASS}
              disabled={disabled || submitting}
              placeholder="(11) 99999-9999"
              autoComplete="tel"
            />
          }
        />
        <Field
          label="CPF / CNPJ"
          error={fieldError("taxId")}
          input={
            <input
              {...form.register("taxId", {
                onChange: event => {
                  event.target.value = maskTaxId(event.target.value);
                },
              })}
              className={INPUT_CLASS}
              disabled={disabled || submitting}
              placeholder="000.000.000-00"
            />
          }
        />
        <Field
          label="CEP"
          error={fieldError("postalCode")}
          input={
            <input
              {...form.register("postalCode", {
                onChange: event => {
                  event.target.value = maskCep(event.target.value);
                },
              })}
              className={INPUT_CLASS}
              disabled={disabled || submitting}
              placeholder="00000-000"
              autoComplete="postal-code"
            />
          }
        />
        <Field
          label="Número"
          error={fieldError("addressNumber")}
          input={
            <input
              {...form.register("addressNumber")}
              className={INPUT_CLASS}
              disabled={disabled || submitting}
              placeholder="123"
            />
          }
        />
        <Field
          label="Complemento"
          error={fieldError("addressComplement")}
          input={
            <input
              {...form.register("addressComplement")}
              className={INPUT_CLASS}
              disabled={disabled || submitting}
              placeholder="Sala, conjunto, bloco"
            />
          }
        />
      </div>

      <div className="rounded-3xl border border-[color:var(--cc-theme-card-border)] bg-[var(--cc-theme-card)] p-5 space-y-4">
        <div className="grid grid-cols-1 gap-4">
          <Field
            label="Número do cartão"
            error={fieldError("cardNumber")}
            input={
              <input
                {...form.register("cardNumber", {
                  onChange: event => {
                    event.target.value = maskCardNumber(event.target.value);
                  },
                })}
                className={INPUT_CLASS}
                disabled={disabled || submitting}
                placeholder="0000 0000 0000 0000"
                inputMode="numeric"
                autoComplete="cc-number"
              />
            }
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[1fr,0.55fr] gap-4">
          <Field
            label="Validade"
            error={fieldError("expiry")}
            input={
              <input
                {...form.register("expiry", {
                  onChange: event => {
                    event.target.value = maskExpiry(event.target.value);
                  },
                })}
                className={INPUT_CLASS}
                disabled={disabled || submitting}
                placeholder="MM/AAAA"
                inputMode="numeric"
                autoComplete="cc-exp"
              />
            }
          />
          <Field
            label="CVV"
            error={fieldError("ccv")}
            input={
              <input
                {...form.register("ccv", {
                  onChange: event => {
                    event.target.value = maskCvv(event.target.value);
                  },
                })}
                className={INPUT_CLASS}
                disabled={disabled || submitting}
                placeholder="123"
                inputMode="numeric"
                autoComplete="cc-csc"
              />
            }
          />
        </div>
      </div>

      {submitError ? (
        <div className="rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-[12px] font-['Space_Grotesk'] font-700 text-red-100">
          {submitError}
        </div>
      ) : null}

      {hideSubmitButton ? null : (
        <button
          type="submit"
          disabled={disabled || submitting}
          className="h-13 w-full rounded-2xl bg-[var(--cc-theme-action-bg)] text-[var(--cc-theme-action-fg)] font-['Syne'] font-800 hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {submitting ? "Processando..." : submitLabel}
        </button>
      )}
    </form>
  );
}

function Field({
  label,
  input,
  error,
}: {
  label: string;
  input: ReactNode;
  error: string | null;
}) {
  return (
    <label className="block space-y-2">
      <span className="block text-[11px] font-800 uppercase tracking-[0.18em] text-[var(--cc-theme-muted)] font-['Space_Grotesk']">
        {label}
      </span>
      {input}
      {error ? (
        <span className="block text-[11px] font-['Space_Grotesk'] font-700 text-red-200">
          {error}
        </span>
      ) : null}
    </label>
  );
}
