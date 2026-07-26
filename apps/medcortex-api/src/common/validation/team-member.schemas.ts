import { z } from "zod";

export const clinicAreaSchema = z.enum([
  "medicina",
  "nutricao",
  "psicologia",
  "odontologia",
  "fisioterapia",
  "estetica",
]);

export const teamAccessLevelSchema = z.enum([
  "owner",
  "doctor_admin",
  "doctor",
  "secretary",
]);

const specialtySchema = z.string().trim().min(1).max(120);
const specialtiesSchema = z
  .array(specialtySchema)
  .max(20)
  .refine(
    values => new Set(values.map(value => value.toLocaleLowerCase("pt-BR"))).size === values.length,
    "Especialidades não podem ser duplicadas."
  );

const professionalFields = {
  areaId: clinicAreaSchema.nullable().optional(),
  specialties: specialtiesSchema.optional().default([]),
  licenseCode: z.string().trim().min(1).max(64).nullable().optional(),
};

type TeamProfessionalFields = {
  accessLevel?: z.infer<typeof teamAccessLevelSchema>;
  areaId?: z.infer<typeof clinicAreaSchema> | null;
  specialties?: string[];
  licenseCode?: string | null;
};

function validateProfessionalFields(
  value: TeamProfessionalFields,
  context: z.RefinementCtx
) {
  if (!value.accessLevel) return;
  if (value.accessLevel === "secretary") {
    if (value.areaId != null) {
      context.addIssue({
        code: "custom",
        path: ["areaId"],
        message: "Secretários não possuem área clínica.",
      });
    }
    if (value.specialties?.length) {
      context.addIssue({
        code: "custom",
        path: ["specialties"],
        message: "Secretários não possuem especialidades clínicas.",
      });
    }
    if (value.licenseCode != null) {
      context.addIssue({
        code: "custom",
        path: ["licenseCode"],
        message: "Secretários não possuem registro profissional.",
      });
    }
    return;
  }

  if (!value.areaId) {
    context.addIssue({
      code: "custom",
      path: ["areaId"],
      message: "Informe uma área clínica para o profissional.",
    });
  }
}

const createMemberFields = {
  fullName: z.string().trim().min(2).max(160),
  email: z.string().trim().email().max(254),
  accessLevel: z
    .enum(["doctor_admin", "doctor", "secretary"])
    .default("doctor"),
  ...professionalFields,
};

export const createTeamMemberSchema = z
  .object(createMemberFields)
  .superRefine(validateProfessionalFields);

export const invitationSchema = z
  .object({
    clinicId: z.string().uuid(),
    ...createMemberFields,
  })
  .superRefine(validateProfessionalFields);

export const updateTeamMemberSchema = z
  .object({
    fullName: z.string().trim().min(2).max(160),
    accessLevel: teamAccessLevelSchema.optional(),
    ...professionalFields,
  })
  .superRefine(validateProfessionalFields);

export type CreateTeamMemberBody = z.infer<typeof createTeamMemberSchema>;
export type UpdateTeamMemberBody = z.infer<typeof updateTeamMemberSchema>;
export type InvitationBody = z.infer<typeof invitationSchema>;
