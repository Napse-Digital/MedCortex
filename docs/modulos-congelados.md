# Módulos congelados — MED-002 (NAPSE-40)

> **Status em 2026-07-25:** fotografia do mecanismo atual, não direção da v1.
> A flag monolítica será substituída por capacidades independentes e
> server-authoritative conforme
> [`PRD-medcortex-v1.md`](./PRD-medcortex-v1.md) e
> `openspec/changes/medcortex-v1-production-scope/`. Não reative todos os
> módulos com uma única flag em produção.

> Congelar = **preservar o código, tirar do bootstrap ativo**. Nada aqui foi apagado.
> Estes módulos voltam pós-MVP, orquestrados via NAF (eventos/skills), não embutidos.

## Backend (`apps/medcortex-api`)

Fora do `AppModule` quando `ATIVAR_MODULOS_CONGELADOS != "true"` (ver `src/app.module.ts`):

| Módulo | Conteúdo | Motivo |
|---|---|---|
| `IntegrationsModule` | Adapters Meta, Evolution, Gemini, Google Calendar, Asaas | Credenciais externas fora do MVP |
| `WhatsAppModule` | Controller + agente WhatsApp | Fora do MVP; maior ativo a retornar via NAF |
| `AiAgentModule` | Agente IA (Gemini/LangGraph) | Fora do MVP |
| `BillingModule` | Controller `team/billing`, Asaas | Fora do MVP |
| `CalendarModule` | Sync Google Calendar | Fora do MVP |
| `WebhooksModule` | Webhooks externos (Meta/Asaas) | Sem integrações ativas |

Mantidos: Postgres, Health, Auth, Queue (BullMQ — será transporte do outbox), Cache,
Team, ClinicOperations. `InfrastructureModule` continua expondo `BILLING_PORT`/`MESSAGING_PORT`
(adapters Postgres puros, sem credencial externa) porque módulos mantidos os injetam.

O worker (`worker.main.ts` / `WorkerModule`) NÃO deve rodar no MVP até o outbox (MED-007)
ter seu próprio processor — os processors atuais são todos de módulos congelados.

## Frontend (`apps/medcortex-web`)

Flag `MODULOS_CONGELADOS` em `src/lib/modulosCongelados.ts` (`VITE_ATIVAR_MODULOS_CONGELADOS`):

- Rotas removidas do router: `/billing`, `/cortexai`, `/relatorios`, `/integrations/whatsapp/meta/callback`.
- Sidebar sem Relatórios/CortexAI.
- Onboarding simplificado: etapas 1 → 2 → 4 → 5 → concluído (3/6 = IA, 7 = WhatsApp,
  8 = billing puladas; conclusão grava `onboarding_completed_at` via `updateClinic`).
- `useSettingsPageData`: query de assinatura desabilitada.
- `Settings`: hook de WhatsApp desativado (clinicId vazio).

## Pendências conhecidas (entram em MED-005)

- `Settings.tsx` ainda renderiza `SubscriptionBento`/`IntegrationCard` com dados nulos —
  limpar visualmente na reforma da tela.
- `Step5Services` mostra texto de "próxima etapa" que pressupõe a etapa 6 — ajustar copy.
- Smoke test manual do fluxo signup → onboarding simplificado → app é obrigatório antes do merge.
