import { randomUUID } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { HttpError } from "../../../errors.js";
import { PostgresDatabase } from "../../persistence/postgres/postgres.database.js";
import type { ClinicOperationsPort } from "../domain/clinic-operations.port.js";

const CLINIC_FIELDS = new Set([
  "name", "phone", "address", "city", "state", "desired_plan", "assistant_area",
  "assistant_specialties", "assistant_prompt", "assistant_personality", "ai_personality", "ai_custom_message",
  "ai_response_time", "ai_greeting", "operation_days", "operation_hours",
  "shift_morning_enabled", "shift_morning_start", "shift_morning_end", "shift_afternoon_enabled",
  "shift_afternoon_start", "shift_afternoon_end", "appointment_in_person_enabled",
  "appointment_online_enabled", "onboarding_step", "onboarding_completed_at",
]);
const SERVICE_FIELDS = new Set(["name", "mode", "duration_minutes", "price_brl"]);
const PATIENT_FIELDS = new Set(["full_name", "phone", "email", "birth_date", "notes"]);
const APPOINTMENT_FIELDS = new Set([
  "patient_id", "patient_name", "service_id", "service_name", "notes",
  "starts_at", "ends_at", "status", "appointment_type",
]);

@Injectable()
export class PostgresClinicOperationsAdapter implements ClinicOperationsPort {
  constructor(private readonly db: PostgresDatabase) {}

  private async update(table: string, id: string, clinicId: string, input: Record<string, unknown>, fields: Set<string>) {
    const entries = Object.entries(input).filter(([key]) => fields.has(key));
    if (!entries.length) {
      const current = await this.db.query(`select * from ${table} where id=$1 and clinic_id=$2 and deleted_at is null`, [id, clinicId]);
      if (!current.rows[0]) throw new HttpError(404, "Registro nao encontrado.");
      return current.rows[0] as Record<string, unknown>;
    }
    const sets = entries.map(([key], index) => `${key}=$${index + 1}`).join(",");
    const values = entries.map(([, value]) => value);
    const result = await this.db.query(
      `update ${table} set ${sets} where id=$${entries.length + 1} and clinic_id=$${entries.length + 2} and deleted_at is null returning *`,
      [...values, id, clinicId]
    );
    if (!result.rows[0]) throw new HttpError(404, "Registro nao encontrado.");
    return result.rows[0] as Record<string, unknown>;
  }

  async listClinicsForUser(userId: string) {
    const result = await this.db.query(
      `select c.*, m.role, m.is_admin from clinics c
       join clinic_members m on m.clinic_id=c.id
       where m.user_id=$1 and m.deleted_at is null order by m.created_at`,
      [userId]
    );
    return result.rows;
  }
  async getClinic(clinicId: string) {
    const result = await this.db.query("select * from clinics where id=$1 limit 1", [clinicId]);
    return (result.rows[0] as Record<string, unknown>) || null;
  }
  async updateClinic(clinicId: string, patch: Record<string, unknown>) {
    const entries = Object.entries(patch).filter(([key]) => CLINIC_FIELDS.has(key));
    if (!entries.length) {
      const clinic = await this.getClinic(clinicId);
      if (!clinic) throw new HttpError(404, "Clinica nao encontrada.");
      return clinic;
    }
    const result = await this.db.query(
      `update clinics set ${entries.map(([key], index) => `${key}=$${index + 1}`).join(",")}
       where id=$${entries.length + 1} returning *`,
      [...entries.map(([, value]) => value), clinicId]
    );
    if (!result.rows[0]) throw new HttpError(404, "Clinica nao encontrada.");
    return result.rows[0] as Record<string, unknown>;
  }
  async createClinicDraft(userId: string, input: { name: string; phone?: string | null; desiredPlan?: string | null }) {
    return this.db.transaction(async client => {
      const clinic = await client.query(
        "insert into clinics(name,phone,desired_plan,onboarding_step) values ($1,$2,$3,2) returning *",
        [input.name, input.phone ?? null, input.desiredPlan || "essencial"]
      );
      await client.query(
        "insert into clinic_members(id,clinic_id,user_id,role,is_admin) values ($1,$2,$3,'owner',true)",
        [randomUUID(), clinic.rows[0].id, userId]
      );
      return clinic.rows[0] as Record<string, unknown>;
    });
  }
  async listServices(clinicId: string) {
    return (await this.db.query("select * from services where clinic_id=$1 and deleted_at is null order by created_at", [clinicId])).rows;
  }
  async createService(clinicId: string, input: Record<string, unknown>) {
    const result = await this.db.query(
      "insert into services(clinic_id,name,mode,duration_minutes,price_brl) values ($1,$2,$3,$4,$5) returning *",
      [clinicId,input.name,input.mode,input.duration_minutes,input.price_brl]
    );
    return result.rows[0] as Record<string, unknown>;
  }
  updateService(clinicId: string, id: string, input: Record<string, unknown>) {
    return this.update("services", id, clinicId, input, SERVICE_FIELDS);
  }
  async deleteService(clinicId: string, id: string) {
    await this.db.query("update services set deleted_at=now() where id=$1 and clinic_id=$2", [id,clinicId]);
  }
  async listPatients(clinicId: string) {
    return (await this.db.query("select * from patients where clinic_id=$1 and deleted_at is null order by created_at desc", [clinicId])).rows;
  }
  async createPatient(clinicId: string, input: Record<string, unknown>) {
    const result = await this.db.query(
      "insert into patients(clinic_id,full_name,phone,email,birth_date,notes) values ($1,$2,$3,$4,$5,$6) returning *",
      [clinicId,input.full_name,input.phone ?? null,input.email ?? null,input.birth_date ?? null,input.notes ?? null]
    );
    return result.rows[0] as Record<string, unknown>;
  }
  updatePatient(clinicId: string, id: string, input: Record<string, unknown>) {
    return this.update("patients", id, clinicId, input, PATIENT_FIELDS);
  }
  async deletePatient(clinicId: string, id: string) {
    await this.db.query("update patients set deleted_at=now() where id=$1 and clinic_id=$2", [id,clinicId]);
  }
  async listAppointments(clinicId: string) {
    return (await this.db.query("select * from appointments where clinic_id=$1 and deleted_at is null order by starts_at", [clinicId])).rows;
  }
  async createAppointment(clinicId: string, input: Record<string, unknown>) {
    const result = await this.db.query(
      "insert into appointments(clinic_id,patient_id,patient_name,service_id,service_name,notes,starts_at,ends_at,status,appointment_type) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning *",
      [clinicId,input.patient_id ?? null,input.patient_name ?? null,input.service_id ?? null,input.service_name ?? null,input.notes ?? null,input.starts_at,input.ends_at,input.status || "scheduled",input.appointment_type ?? null]
    );
    return result.rows[0] as Record<string, unknown>;
  }
  updateAppointment(clinicId: string, id: string, input: Record<string, unknown>) {
    return this.update("appointments", id, clinicId, input, APPOINTMENT_FIELDS);
  }
  async deleteAppointment(clinicId: string, id: string) {
    await this.db.query("update appointments set deleted_at=now() where id=$1 and clinic_id=$2", [id,clinicId]);
  }
  async listNotifications(clinicId: string) {
    return (await this.db.query("select * from clinic_notifications where clinic_id=$1 and active=true order by updated_at desc", [clinicId])).rows;
  }
}
