import { describe, expect, it } from "vitest";
import {
  createTeamMemberSchema,
  invitationSchema,
  updateTeamMemberSchema,
} from "./team-member.schemas.js";

describe("team member schemas", () => {
  it("accepts a doctor with a known clinical area", () => {
    expect(
      createTeamMemberSchema.safeParse({
        fullName: "Dra. Maria",
        email: "maria@example.test",
        accessLevel: "doctor",
        areaId: "medicina",
        specialties: ["Cardiologia"],
        licenseCode: "CRM 123",
      }).success
    ).toBe(true);
  });

  it("rejects unknown or missing professional areas", () => {
    expect(
      createTeamMemberSchema.safeParse({
        fullName: "Dr. João",
        email: "joao@example.test",
        accessLevel: "doctor",
        areaId: "astrologia",
      }).success
    ).toBe(false);
    expect(
      createTeamMemberSchema.safeParse({
        fullName: "Dr. João",
        email: "joao@example.test",
        accessLevel: "doctor",
      }).success
    ).toBe(false);
  });

  it("rejects clinical fields for secretaries", () => {
    expect(
      createTeamMemberSchema.safeParse({
        fullName: "Secretária",
        email: "secretaria@example.test",
        accessLevel: "secretary",
        areaId: "medicina",
        specialties: ["Clínica Geral"],
      }).success
    ).toBe(false);
  });

  it("rejects duplicate specialties and invalid invitation areas", () => {
    expect(
      updateTeamMemberSchema.safeParse({
        fullName: "Dra. Maria",
        accessLevel: "doctor",
        areaId: "medicina",
        specialties: ["Cardiologia", "cardiologia"],
      }).success
    ).toBe(false);
    expect(
      invitationSchema.safeParse({
        clinicId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        fullName: "Dra. Maria",
        email: "maria@example.test",
        accessLevel: "doctor",
        areaId: "inexistente",
      }).success
    ).toBe(false);
  });
});
