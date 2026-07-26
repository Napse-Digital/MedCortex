import { Module } from "@nestjs/common";
import { AiAgentModule } from "./modules/ai-agent/ai-agent.module.js";
import { AuthModule } from "./modules/auth/auth.module.js";
import { BillingModule } from "./modules/billing/billing.module.js";
import { CacheModule } from "./modules/cache/cache.module.js";
import { CalendarModule } from "./modules/calendar/calendar.module.js";
import { HealthModule } from "./modules/health/health.module.js";
import { IntegrationsModule } from "./modules/integrations/integrations.module.js";
import { QueueModule } from "./modules/queues/queue.module.js";
import { TeamModule } from "./modules/team/team.module.js";
import { WebhooksModule } from "./modules/webhooks/webhooks.module.js";
import { WhatsAppModule } from "./modules/whatsapp/whatsapp.module.js";
import { PostgresModule } from "./modules/persistence/postgres/postgres.module.js";
import { ClinicOperationsModule } from "./modules/clinic-operations/clinic-operations.module.js";
import { EventosModule } from "./modules/eventos/eventos.module.js";
import { SecurityModule } from "./modules/security/security.module.js";

/**
 * MED-002 (NAPSE-40) — Módulos congelados fora do MVP do MedCortex.
 *
 * Congelar = preservar o código, tirar do bootstrap. NÃO apagar.
 * Estes módulos (billing Asaas, WhatsApp Meta/Evolution, agente IA/Gemini,
 * Google Calendar e webhooks externos) voltam pós-MVP, orquestrados via NAF.
 *
 * Para reativar em desenvolvimento: ATIVAR_MODULOS_CONGELADOS=true
 * (exige as credenciais correspondentes: Asaas, Meta, Gemini, Evolution, Google).
 */
const MODULOS_CONGELADOS = [
  IntegrationsModule,
  WhatsAppModule,
  AiAgentModule,
  BillingModule,
  CalendarModule,
  WebhooksModule,
];

const ativarCongelados =
  process.env.ATIVAR_MODULOS_CONGELADOS?.trim().toLowerCase() === "true";

@Module({
  imports: [
    PostgresModule,
    SecurityModule,
    HealthModule,
    AuthModule,
    QueueModule,
    CacheModule,
    TeamModule,
    ClinicOperationsModule,
    EventosModule,
    ...(ativarCongelados ? MODULOS_CONGELADOS : []),
  ],
})
export class AppModule {}
