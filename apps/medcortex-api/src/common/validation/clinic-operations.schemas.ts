import { z } from "zod";

const isoDateTimeSchema = z.string().datetime({ offset: true });
const nullableText = (maxLength: number) =>
  z.string().trim().min(1).max(maxLength).nullable().optional();

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(value => {
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }, "Data inválida.");

const nonEmptyPatch = <T extends Record<string, unknown>>(value: T) =>
  Object.keys(value).length > 0;

export const serviceModeSchema = z.enum(["in_person", "online"]);
export const appointmentStatusSchema = z.enum([
  "scheduled",
  "confirmed",
  "completed",
  "canceled",
]);
export const appointmentTypeSchema = serviceModeSchema;

const serviceFields = {
  name: z.string().trim().min(1).max(120),
  mode: serviceModeSchema,
  duration_minutes: z.number().int().min(5).max(600),
  price_brl: z.number().finite().nonnegative().max(9_999_999_999.99).nullable(),
};

export const serviceCreateSchema = z.object(serviceFields);
export const serviceUpdateSchema = z
  .object(serviceFields)
  .partial()
  .refine(nonEmptyPatch, "Informe ao menos um campo para atualizar.");

const patientFields = {
  full_name: z.string().trim().min(2).max(160),
  phone: z
    .string()
    .trim()
    .regex(/^[+0-9().\s-]{7,32}$/)
    .nullable()
    .optional(),
  email: z.string().trim().email().max(254).nullable().optional(),
  birth_date: isoDateSchema.nullable().optional(),
  notes: nullableText(4_000),
};

export const patientCreateSchema = z.object(patientFields);
export const patientUpdateSchema = z
  .object(patientFields)
  .partial()
  .refine(nonEmptyPatch, "Informe ao menos um campo para atualizar.");

const appointmentResourceFields = {
  patient_id: z.string().uuid().nullable().optional(),
  patient_name: nullableText(160),
  service_id: z.string().uuid().nullable().optional(),
  service_name: nullableText(120),
  notes: nullableText(4_000),
  status: appointmentStatusSchema.optional(),
  appointment_type: appointmentTypeSchema.nullable().optional(),
};

function validateInterval(
  value: { starts_at?: string; ends_at?: string },
  context: z.RefinementCtx
) {
  if (!value.starts_at || !value.ends_at) return;
  if (Date.parse(value.ends_at) <= Date.parse(value.starts_at)) {
    context.addIssue({
      code: "custom",
      path: ["ends_at"],
      message: "O término deve ocorrer depois do início.",
    });
  }
}

export const appointmentCreateSchema = z
  .object({
    ...appointmentResourceFields,
    starts_at: isoDateTimeSchema,
    ends_at: isoDateTimeSchema,
  })
  .superRefine(validateInterval);

export const appointmentUpdateSchema = z
  .object({
    ...appointmentResourceFields,
    starts_at: isoDateTimeSchema.optional(),
    ends_at: isoDateTimeSchema.optional(),
  })
  .refine(nonEmptyPatch, "Informe ao menos um campo para atualizar.")
  .superRefine((value, context) => {
    const hasStart = Object.prototype.hasOwnProperty.call(value, "starts_at");
    const hasEnd = Object.prototype.hasOwnProperty.call(value, "ends_at");
    if (hasStart !== hasEnd) {
      context.addIssue({
        code: "custom",
        path: hasStart ? ["ends_at"] : ["starts_at"],
        message: "Início e término devem ser atualizados juntos.",
      });
      return;
    }
    validateInterval(value, context);
  });

export type ServiceCreateInput = z.infer<typeof serviceCreateSchema>;
export type ServiceUpdateInput = z.infer<typeof serviceUpdateSchema>;
export type PatientCreateInput = z.infer<typeof patientCreateSchema>;
export type PatientUpdateInput = z.infer<typeof patientUpdateSchema>;
export type AppointmentCreateInput = z.infer<typeof appointmentCreateSchema>;
export type AppointmentUpdateInput = z.infer<typeof appointmentUpdateSchema>;
