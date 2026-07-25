/**
 * cortexos-contracts — Envelope canônico de eventos vertical → NAF (v2).
 *
 * Evolução do `CortexEvent` v1 do ClinicCortex: preserva `idempotencyKey`/`requestId`
 * e adiciona `tenantId`/`brand`/`entityId`/`actorId`.
 *
 * Princípios (MED-006 / NAPSE-44):
 * - O NAF nunca lê o banco da vertical: a vertical grava o evento no outbox local
 *   (mesma transação da mutação) e um worker entrega por HTTP assinado (HMAC).
 * - `idempotencyKey` é única por evento; o NAF descarta duplicatas.
 * - `tenantId` no MVP do MedCortex é o `clinicId` (tenant == clínica).
 */
import { randomUUID } from "node:crypto";
import { z } from "zod";

/** Verticais conhecidas. Novas verticais entram aqui quando saírem do papel. */
export type MarcaVertical =
  | "medcortex"
  | "psiccortex"
  | "nutricortex"
  | "vetcortex";

/** Eventos do MVP do MedCortex (padrão `entidade.acao`). */
export type NomeEventoMedCortex =
  | "patient.created"
  | "professional.created"
  | "appointment.scheduled"
  | "appointment.cancelled"
  | "attendance.started"
  | "attendance.finished"
  | "document.created"
  | "task.created"
  | "followup.required";

export const NOMES_EVENTOS_MEDCORTEX = [
  "patient.created",
  "professional.created",
  "appointment.scheduled",
  "appointment.cancelled",
  "attendance.started",
  "attendance.finished",
  "document.created",
  "task.created",
  "followup.required",
] as const satisfies readonly NomeEventoMedCortex[];

export type AmbienteExecucao = "local" | "homolog" | "production";

/** Envelope canônico de evento vertical → NAF. */
export type EventoVertical<P = Record<string, unknown>> = {
  /** Nome do evento, padrão `entidade.acao`. */
  event: NomeEventoMedCortex | (string & {});
  /** Versão do contrato do envelope. */
  versao: 2;
  /** Tenant emissor (no MVP do MedCortex: clinicId). */
  tenantId: string;
  /** Vertical emissora. */
  brand: MarcaVertical;
  /** Entidade principal afetada. */
  entityId: string;
  /** Quem causou o evento (membro) ou "system". */
  actorId: string;
  /** ISO-8601 (com offset ou UTC). */
  timestamp: string;
  /** Chave de idempotência — única por evento; o NAF descarta duplicatas. */
  idempotencyKey: string;
  /** Correlação com a request de origem. */
  requestId: string;
  /** Dados específicos do evento. */
  payload: P;
  metadata: {
    /** Serviço emissor, ex.: "medcortex-api". */
    source: string;
    /** Versão do schema do payload, ex.: "1.0". */
    version: string;
    environment: AmbienteExecucao;
  };
};

/** Schema Zod do envelope (validação na emissão e na ingestão pelo NAF). */
export const esquemaEventoVertical = z.object({
  event: z.string().regex(/^[a-z][a-z0-9_-]*\.[a-z][a-z0-9_-]*$/, {
    message: "event deve seguir o padrão entidade.acao (minúsculas)",
  }),
  versao: z.literal(2),
  tenantId: z.string().min(1),
  brand: z.enum(["medcortex", "psiccortex", "nutricortex", "vetcortex"]),
  entityId: z.string().min(1),
  actorId: z.string().min(1),
  timestamp: z.iso.datetime({ offset: true }),
  idempotencyKey: z.string().min(8),
  requestId: z.string().min(1),
  payload: z.record(z.string(), z.unknown()),
  metadata: z.object({
    source: z.string().min(1),
    version: z.string().min(1),
    environment: z.enum(["local", "homolog", "production"]),
  }),
});

/**
 * Gera um UUID de forma segura nos runtimes suportados
 * (Node 18+ via node:crypto; browsers/edge via globalThis.crypto).
 */
function gerarUuid(): string {
  if (typeof randomUUID === "function") return randomUUID();
  const cryptoGlobal = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (cryptoGlobal?.randomUUID) return cryptoGlobal.randomUUID();
  throw new Error(
    "Nenhuma fonte segura de UUID disponível neste runtime — informe idempotencyKey explicitamente."
  );
}

/** Cria um evento válido preenchendo versão, timestamp e idempotencyKey. */
export function criarEvento<P extends Record<string, unknown>>(
  entrada: Omit<EventoVertical<P>, "versao" | "timestamp" | "idempotencyKey"> & {
    idempotencyKey?: string;
    timestamp?: string;
  }
): EventoVertical<P> {
  const evento: EventoVertical<P> = {
    ...entrada,
    versao: 2,
    timestamp: entrada.timestamp ?? new Date().toISOString(),
    idempotencyKey: entrada.idempotencyKey ?? gerarUuid(),
  };

  // Valida o envelope na emissão — evento inválido nunca deve chegar ao outbox.
  esquemaEventoVertical.parse(evento);

  return evento;
}

/** Valida um payload desconhecido (lado NAF / ingestão). Lança ZodError se inválido. */
export function validarEvento(valor: unknown): EventoVertical {
  return esquemaEventoVertical.parse(valor) as EventoVertical;
}
