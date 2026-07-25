import { describe, expect, it } from "vitest";
import {
  criarEvento,
  esquemaEventoVertical,
  validarEvento,
} from "./evento.js";

const entradaBase = {
  event: "appointment.scheduled" as const,
  tenantId: "tenant_123",
  brand: "medcortex" as const,
  entityId: "appt_456",
  actorId: "user_789",
  requestId: "req_abc",
  payload: {
    patientId: "patient_001",
    professionalId: "professional_001",
    scheduledAt: "2026-06-12T14:00:00-03:00",
  },
  metadata: {
    source: "medcortex-api",
    version: "1.0",
    environment: "local" as const,
  },
};

describe("criarEvento", () => {
  it("preenche versao, timestamp e idempotencyKey", () => {
    const evento = criarEvento(entradaBase);

    expect(evento.versao).toBe(2);
    expect(evento.idempotencyKey).toMatch(/[0-9a-f-]{36}/);
    expect(() => new Date(evento.timestamp)).not.toThrow();
    expect(evento.event).toBe("appointment.scheduled");
  });

  it("respeita idempotencyKey explícita (idempotência ponta a ponta)", () => {
    const evento = criarEvento({
      ...entradaBase,
      idempotencyKey: "chave-fixa-12345678",
    });
    expect(evento.idempotencyKey).toBe("chave-fixa-12345678");
  });

  it("rejeita evento fora do padrão entidade.acao", () => {
    expect(() =>
      criarEvento({ ...entradaBase, event: "EventoInvalido" })
    ).toThrow();
  });

  it("rejeita brand desconhecida", () => {
    expect(() =>
      criarEvento({
        ...entradaBase,
        brand: "outracortex" as unknown as "medcortex",
      })
    ).toThrow();
  });
});

describe("validarEvento (lado NAF / ingestão)", () => {
  it("aceita o exemplo canônico do contrato", () => {
    const exemplo = {
      event: "appointment.scheduled",
      versao: 2,
      tenantId: "tenant_123",
      brand: "medcortex",
      entityId: "appt_456",
      actorId: "user_789",
      timestamp: "2026-06-11T18:00:00-03:00",
      idempotencyKey: "9c2e6c1a-0000-4000-8000-000000000000",
      requestId: "req_abc",
      payload: {
        patientId: "patient_001",
        professionalId: "professional_001",
        scheduledAt: "2026-06-12T14:00:00-03:00",
      },
      metadata: {
        source: "medcortex-api",
        version: "1.0",
        environment: "production",
      },
    };

    expect(() => validarEvento(exemplo)).not.toThrow();
  });

  it("rejeita envelope sem idempotencyKey", () => {
    const semChave: Record<string, unknown> = {
      ...criarEvento(entradaBase),
    };
    delete semChave.idempotencyKey;
    expect(() => validarEvento(semChave)).toThrow();
  });

  it("rejeita versão diferente de 2", () => {
    const evento = { ...criarEvento(entradaBase), versao: 1 };
    expect(esquemaEventoVertical.safeParse(evento).success).toBe(false);
  });
});
