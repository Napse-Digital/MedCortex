/**
 * MED-007 (NAPSE-45) — Outbox de eventos MedCortex → NAF (fundação).
 *
 * Regra de arquitetura: o domínio NUNCA chama o NAF diretamente.
 * Fluxo correto: domínio → registrarEvento(client, evento) NA MESMA TRANSAÇÃO
 * da mutação → worker (futuro, BullMQ) lê pendentes → POST {NAF}/v1/events/ingest
 * com HMAC-SHA256 (header X-Napse-Signature) → marca entregue/erro/dead.
 *
 * Nesta fase existe apenas a escrita transacional. O worker de entrega e a
 * assinatura HMAC entram quando o endpoint de ingest do NAF existir (MED-008,
 * que depende do M3/naf_events — NAPSE-38). Até lá o outbox acumula sem perda.
 */
import { Injectable } from "@nestjs/common";
import type { PoolClient } from "pg";
import {
  criarEvento,
  type EventoVertical,
  type NomeEventoMedCortex,
} from "cortexos-contracts";
import { config } from "../../config.js";
import { PostgresDatabase } from "../persistence/postgres/postgres.database.js";

export type RegistrarEventoEntrada<P extends Record<string, unknown>> = {
  /** Nome do evento (entidade.acao). */
  event: NomeEventoMedCortex;
  /** Tenant emissor — no MVP, o clinicId. */
  clinicId: string;
  /** Entidade principal afetada. */
  entityId: string;
  /** Membro causador ou "system". */
  actorId: string;
  /** Correlação com a request HTTP de origem. */
  requestId: string;
  payload: P;
  /** Opcional: chave explícita para idempotência ponta a ponta. */
  idempotencyKey?: string;
};

@Injectable()
export class OutboxService {
  constructor(private readonly db: PostgresDatabase) {}

  /**
   * Registra um evento no outbox DENTRO da transação da mutação.
   * Passe o `client` da transação corrente — nunca abra transação separada,
   * senão o evento pode existir sem a mutação (ou vice-versa).
   *
   * Duplicatas (mesma idempotencyKey) são ignoradas silenciosamente:
   * o evento já registrado é a verdade.
   */
  async registrarEvento<P extends Record<string, unknown>>(
    client: PoolClient,
    entrada: RegistrarEventoEntrada<P>
  ): Promise<EventoVertical<P>> {
    const evento = criarEvento<P>({
      event: entrada.event,
      tenantId: entrada.clinicId,
      brand: "medcortex",
      entityId: entrada.entityId,
      actorId: entrada.actorId,
      requestId: entrada.requestId,
      payload: entrada.payload,
      ...(entrada.idempotencyKey
        ? { idempotencyKey: entrada.idempotencyKey }
        : {}),
      metadata: {
        source: "medcortex-api",
        version: "1.0",
        environment: config.appEnvironment,
      },
    });

    await client.query(
      `insert into outbox_eventos (clinic_id, event_name, idempotency_key, envelope)
       values ($1, $2, $3, $4::jsonb)
       on conflict (idempotency_key) do nothing`,
      [evento.tenantId, evento.event, evento.idempotencyKey, JSON.stringify(evento)]
    );

    return evento;
  }

  /** Pendentes prontos para entrega (uso futuro do worker — MED-007 parte 2). */
  async listarPendentes(limite = 50) {
    const result = await this.db.query(
      `select id, envelope, attempts
         from outbox_eventos
        where status in ('pendente', 'erro')
          and (next_retry_at is null or next_retry_at <= now())
        order by created_at
        limit $1`,
      [limite]
    );
    return result.rows;
  }
}
