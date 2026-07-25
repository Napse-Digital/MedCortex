/**
 * MED-007 (NAPSE-45) — Módulo de eventos (outbox MedCortex → NAF).
 * Fase atual: apenas escrita transacional (OutboxService).
 * Próxima fase: worker de entrega (BullMQ + HMAC) quando MED-008 existir no NAF.
 */
import { Module } from "@nestjs/common";
import { PostgresModule } from "../persistence/postgres/postgres.module.js";
import { OutboxService } from "./outbox.service.js";

@Module({
  imports: [PostgresModule],
  providers: [OutboxService],
  exports: [OutboxService],
})
export class EventosModule {}
