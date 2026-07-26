import { describe, expect, it } from "vitest";
import {
  appointmentCreateSchema,
  appointmentUpdateSchema,
  patientCreateSchema,
  patientUpdateSchema,
  serviceCreateSchema,
  serviceUpdateSchema,
} from "./clinic-operations.schemas.js";

describe("clinic operation schemas", () => {
  it("accepts a valid service and strips untrusted fields", () => {
    const parsed = serviceCreateSchema.parse({
      name: "Consulta",
      mode: "in_person",
      duration_minutes: 30,
      price_brl: 250,
      clinic_id: "untrusted",
    });

    expect(parsed).not.toHaveProperty("clinic_id");
  });

  it.each([
    { mode: "hybrid" },
    { duration_minutes: 0 },
    { duration_minutes: 601 },
    { price_brl: -0.01 },
  ])("rejects an invalid service field: %o", patch => {
    expect(
      serviceCreateSchema.safeParse({
        name: "Consulta",
        mode: "in_person",
        duration_minutes: 30,
        price_brl: 250,
        ...patch,
      }).success
    ).toBe(false);
  });

  it("rejects empty and invalid service updates", () => {
    expect(serviceUpdateSchema.safeParse({}).success).toBe(false);
    expect(
      serviceUpdateSchema.safeParse({ duration_minutes: 2 }).success
    ).toBe(false);
  });

  it("validates patient contact and birth date on create and update", () => {
    expect(
      patientCreateSchema.safeParse({
        full_name: "Paciente Teste",
        email: "invalido",
      }).success
    ).toBe(false);
    expect(
      patientUpdateSchema.safeParse({ birth_date: "2025-02-30" }).success
    ).toBe(false);
    expect(patientUpdateSchema.safeParse({}).success).toBe(false);
  });

  it("rejects invalid appointment status and reversed intervals", () => {
    expect(
      appointmentCreateSchema.safeParse({
        starts_at: "2026-08-01T11:00:00.000Z",
        ends_at: "2026-08-01T10:00:00.000Z",
        status: "unknown",
      }).success
    ).toBe(false);
  });

  it("requires both interval endpoints on appointment updates", () => {
    expect(
      appointmentUpdateSchema.safeParse({
        starts_at: "2026-08-01T10:00:00.000Z",
      }).success
    ).toBe(false);
    expect(
      appointmentUpdateSchema.safeParse({
        starts_at: "2026-08-01T10:00:00.000Z",
        ends_at: "2026-08-01T11:00:00.000Z",
      }).success
    ).toBe(true);
  });
});
