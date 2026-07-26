# MedCortex - consolidacao arquitetural historica

> **Status em 2026-07-25:** este documento preserva contexto da retirada do
> Supabase e da arquitetura assíncrona, mas deixou de ser a fonte canônica de
> produto e go-live. Naming, paths, domínios e comandos legados podem estar
> desatualizados. Consulte `docs/README.md`, `docs/PRD-medcortex-v1.md` e
> `openspec/changes/medcortex-v1-production-scope/`.

Gerado em: 2026-05-07
Atualizado em: 2026-05-26 - implementacao PostgreSQL/API-first e gates restantes para go-live

Este arquivo e a referencia operacional e arquitetural atual do ClinicCortex. A fonte de decisao para arquitetura assincrona continua sendo `docs/cortexos-event-driven-architecture.md`.

## 1. Resumo executivo

O backend oficial e a CortexOS-API, um monolito modular NestJS em `cortexos-api`. Ele centraliza HTTP, webhooks, autorizacao, publicacao de eventos, integracoes externas e workers BullMQ.

A stack operacional atual e:

- frontend React/Vite;
- CortexOS-API em NestJS;
- Redis para BullMQ e cache;
- workers NestJS;
- PostgreSQL self-hosted para dados e identidade local;
- Nginx edge com Certbot para homologacao e producao.

Nao existe mais proxy proxy legado nem runtime operacional de automacao externa no projeto. Integracoes externas devem ser tratadas como providers substituiveis via ports/adapters.

## 2. Runtime e servicos

| Servico | Papel |
| --- | --- |
| `app` | Frontend, landing e app autenticado. |
| `cortexos-api` | Backend NestJS/event gateway na porta `3002`. |
| `worker-*` | Consumers BullMQ por dominio. |
| `redis` | Fila, retry, estado BullMQ e cache temporario. |
| `postgres` | Fonte da verdade para identidade e dados dos dominios. |
| `nginx-edge` | Edge publico, TLS, ACME, logs e roteamento por dominio. |
| `certbot` | Emissao e renovacao de certificados. |

Dominios oficiais:

- producao: `cliniccortex.com.br`, `www.cliniccortex.com.br`, `app.cliniccortex.com.br`, `wa.cliniccortex.com.br`, `adm.cliniccortex.com.br`;
- homologacao: `hml-cliniccortex.com.br`, `hml-app.cliniccortex.com.br`, `wa-hml.cliniccortex.com.br`;
- local: landing em `https://localhost:3000`, app em `https://app.localhost:3000`, API em `http://localhost:3002`.

## 3. Backend NestJS

Entrypoints:

- `apps/medcortex-api/src/main.ts`: bootstrap HTTP NestJS;
- `apps/medcortex-api/src/worker.main.ts`: bootstrap worker NestJS;
- `apps/medcortex-api/src/app.module.ts`: modulo raiz da API.

Modulos principais:

- `health`;
- `auth`;
- `identity-access`;
- `clinic-operations`;
- `persistence/postgres`;
- `team`;
- `whatsapp`;
- `billing`;
- `calendar`;
- `webhooks`;
- `queues`;
- `cache`;
- `workers`;
- `integrations`;
- `infrastructure`.

Contratos HTTP:

- sucesso JSON: `{ "ok": true, "data": ... }`;
- erro JSON: `{ "ok": false, "error": { "code", "message", "details", "requestId" } }`;
- excecao: `GET /whatsapp/meta/webhook` retorna `text/plain` por exigencia da Meta.

APIs internas usam `Cache-Control: no-store` e `X-Request-Id`.

## 4. Rotas principais

Health:

- `GET /health` — liveness público mínimo;
- `GET /health/diagnostics` — diagnóstico operacional autenticado por
  `Authorization: Bearer <DIAGNOSTICS_TOKEN>`.

Auth local:

- `POST /auth/bootstrap`;
- `POST /auth/login`;
- `POST /auth/logout`;
- `GET /auth/session`;
- `POST /auth/invitations`;
- `POST /auth/invitations/accept`;
- `POST /auth/password-reset/request`;
- `POST /auth/password-reset/confirm`;
- `POST /auth/sessions/:id/revoke`.

Team:

- `GET /team/clinics/:clinicId/plans`;
- `PATCH /team/clinics/:clinicId/plan`;
- `GET /team/clinics/:clinicId/members`;
- `POST /team/clinics/:clinicId/members`;
- `PATCH /team/clinics/:clinicId/members/:memberId`;
- `POST /team/internal/auth/resolve`.

Clinic Operations:

- `GET|POST /clinics`;
- `GET|PATCH /clinics/:clinicId`;
- `GET|POST|PATCH|DELETE /clinics/:clinicId/services/*`;
- `GET|POST|PATCH|DELETE /clinics/:clinicId/patients/*`;
- `GET|POST|PATCH|DELETE /clinics/:clinicId/appointments/*`;
- `GET /clinics/:clinicId/notifications`.

WhatsApp:

- `POST /whatsapp/connections/onboarding/session`;
- `GET /whatsapp/connections/status`;
- `POST /whatsapp/connections/onboarding/complete`;
- `GET /whatsapp/meta/webhook`;
- `POST /whatsapp/meta/webhook`;
- `POST /whatsapp/_drain`;
- `POST /whatsapp/agent/_drain`;
- `POST /whatsapp/messages/send`.

Webhooks:

- `POST /webhooks/meta`;
- `POST /webhooks/evolution`;
- `POST /webhooks/evolution/:eventSlug`;
- `POST /webhooks/asaas`;
- `POST /webhooks/google-calendar`.

## 5. Event-driven architecture

Fluxo padrao:

```text
HTTP/Webhook
  -> schema validation
  -> application use case curto
  -> CortexEvent
  -> BullMQ queue
  -> worker
  -> provider adapter
  -> persistence
```

Filas padrao:

- `billing-events`;
- `calendar-sync-events`;
- `whatsapp-events`;
- `notifications`;
- `ai-processing`;
- `dead-letter`.

Todo job deve ser pequeno, idempotente e rastreavel por `requestId` e `idempotencyKey`. Webhooks novos nao devem responder `2xx` se o evento nao foi persistido ou enfileirado com sucesso.

## 6. Retirada do Supabase e PostgreSQL

O runtime compilado foi convertido para PostgreSQL controlado pela aplicacao. Nao existem dados produtivos a importar; homologacao e reconstruida com migrations SQL e seeds deterministicas.

Implementado no worktree:

- ports separados `IdentityAccessPort`, `ClinicOperationsPort`, `BillingPort` e `MessagingPort`, com adapters PostgreSQL;
- auth propria da CortexOS-API com Argon2id, sessao opaca hash, cookie seguro, CSRF/origin, convite/reset e adapter SMTP;
- frontend API-first, inclusive onboarding, convite e reset; o browser nao acessa tabelas ou auth de fornecedor;
- remocao do SDK, repositories anteriores e variaveis de runtime; compose/workflows exigem PostgreSQL e secrets locais;
- CI com busca bloqueante de referencias executaveis ao provider retirado e smoke Argon2id da imagem Alpine.

Gates ainda obrigatorios antes do go-live:

- contract/integration/E2E tests, inclusive isolamento por clinica e proibicao de request ao provider removido;
- executar migrations/seeds em banco limpo, backup criptografado off-VPS e restore comprovado em homologacao;
- executar em homologacao o pipeline configurado para transferir a imagem API validada pela CI e confirmar rollback/health.

Documento de prontidao e decisao: `docs/langgraph-postgres-production-plan.md`.
Plano executavel Spec-Driven: `openspec/changes/langgraph-postgres-production-runtime/`.

## 7. WhatsApp

WhatsApp roda dentro da CortexOS-API e deve seguir a mesma fronteira dos outros dominios.

Responsabilidades atuais:

- onboarding Meta Embedded Signup;
- teste Evolution API como provider alternativo por feature flag;
- status de conexao;
- webhook Meta e webhook Evolution;
- persistencia de eventos/mensagens;
- envio de mensagem;
- acionamento de agente IA quando habilitado.

Teste Evolution API:

- Meta continua default: `WHATSAPP_PROVIDER=meta`;
- Evolution entra somente com `WHATSAPP_PROVIDER=evolution`;
- a instancia e criada/reaproveitada com `integration: "WHATSAPP-BUSINESS"`;
- a API externa fica fora da stack Docker inicial;
- secrets ficam apenas na CortexOS-API: `EVOLUTION_API_BASE_URL`, `EVOLUTION_API_KEY`, `EVOLUTION_WEBHOOK_TOKEN`;
- webhook publico: `POST /webhooks/evolution` e, quando `webhookByEvents=true`, `POST /webhooks/evolution/:eventSlug`;
- eventos aceitos inicialmente: `MESSAGES_UPSERT`, `MESSAGES_UPDATE`, `SEND_MESSAGE`, `CONNECTION_UPDATE`;
- rollback operacional: voltar `WHATSAPP_PROVIDER=meta` e reiniciar a CortexOS-API.

Teste local Evolution:

- a Evolution API fica fora da stack local;
- a CortexOS-API roda em `http://localhost:3002`;
- um tunel publico, como `ngrok http 3002`, deve encaminhar webhooks externos para a API local;
- o webhook externo deve apontar para `https://<tunel-publico>/webhooks/evolution`;
- no compose local, `EVOLUTION_WEBHOOK_TOKEN` possui fallback `local-evolution-webhook-token` para smoke manual;
- `WHATSAPP_PROVIDER=evolution` so deve ser usado no ambiente de teste; Meta continua default para rollback rapido.

Limites conhecidos do teste Evolution:

- o agent automatico ainda usa o runtime legado de envio Meta e deve ficar desligado durante o teste;
- dados de instancia ficam em `whatsapp_connections.connection_metadata`, coberto pelo baseline SQL versionado;
- o servidor Evolution externo precisa conseguir enviar o token de webhook em header (`x-evolution-webhook-token` ou `Authorization: Bearer ...`).

Proxima limpeza arquitetural recomendada:

- quebrar `WhatsAppService` em use cases menores;
- mover logica do agente para `ai-agent`;
- tornar `whatsapp-events` o caminho principal;
- manter drains HTTP apenas como compatibilidade temporaria ate os workers cobrirem o fluxo.

## 7.1 Frontend de onboarding

O passo 8 do onboarding e controlado por `src/pages/onboarding/Step8Billing.tsx`.

Decisao atual:

- `Step8Billing` nao deve usar `useSettingsPageData`, porque esse hook agrega dados de configuracoes, equipe, membership, patient count e entry gate;
- o passo 8 usa `useOnboardingBillingStepData(clinicId)`, hook especifico para carregar apenas clinica, planos e billing state;
- o passo 8 nao deve permitir troca de plano; o plano ja foi escolhido antes e a tela final deve focar somente na cobranca;
- o cartao e opcional no passo 8: o formulario permite salvar cartao, mas o botao `Continuar` do rodape deve abrir o popup final sem validar campos de cartao;
- o popup final de entrada no app deve ser exibido antes de concluir o onboarding e chamar o redirecionamento para dentro da aplicacao;
- o formulario de cartao usa atributos `autocomplete` padrao, mas o Chrome pode bloquear autofill de metodos de pagamento se a URL nao estiver em contexto seguro;
- o teste local correto e `https://app.localhost:3000`; se o certificado local nao estiver confiavel, o aviso de autofill inseguro pode continuar aparecendo mesmo com o formulario correto;
- se clinica/billing falhar, a tela deve mostrar erro acionavel e botao de retry, nao ficar indefinidamente em `Carregando cobranca...`;
- prefetch de sidebar continua separado em `AppSidebar.handlePrefetch` e nao deve bloquear o onboarding.

## 8. Integracoes externas

Providers atuais:

- Meta Graph API / WhatsApp;
- Evolution API / WhatsApp;
- Gemini;
- Asaas;
- Google Calendar;
- PostgreSQL;
- SMTP transacional;
- Redis/BullMQ.

Regra: nenhum controller ou dominio deve depender diretamente de SDK externo. A dependencia correta e via port/interface e adapter de infraestrutura.

Ports recomendados:

- `IdentityAccessPort`;
- `ClinicOperationsPort`;
- `BillingPort`;
- `MessagingPort`;
- `PaymentGatewayPort`;
- `MessagingProviderPort`;
- `AiModelPort`;
- `CalendarProviderPort`;
- `QueuePort`;
- `CachePort`.

## 9. Infra, deploy e CI/CD

Nginx edge e a unica camada publica de proxy.

Arquivos canonicos:

- `deploy/nginx/docker-compose.edge.yml`;
- `deploy/nginx/nginx.conf`;
- `deploy/nginx/conf.d/*`;
- `deploy/nginx/init-letsencrypt.sh`;
- `deploy/hostinger/docker-compose.yml`;
- `.github/workflows/ci.yml`;
- `.github/workflows/deploy-homolog.yml`;
- `.github/workflows/deploy-production.yml`;
- `.github/workflows/deploy-edge-homolog.yml`;
- `.github/workflows/deploy-edge-production.yml`.

Branches:

- `feature/*`: valida CI, sem deploy automatico;
- `homolog`: deploy automatico de homologacao;
- `main`: deploy de producao com approval.

Secrets ficam em GitHub Environments e sao materializados como `/opt/cliniccortex/env/*.env` durante deploy.

## 10. Arquitetura desejada

Manter monolito modular NestJS:

```text
Controller
  -> Application Use Case
  -> Domain Policy/Entity
  -> Port
  -> Adapter
```

DDD pragmatico:

- `identity-access`;
- `clinic-team`;
- `messaging`;
- `billing`;
- `calendar`;
- `ai-agent`;
- `notifications`;
- `audit-events`.

Evitar microservicos agora. Separar por modulo e contrato, nao por container.

## 10.1 LangGraph no bounded context de AI Conversation

Estado atual:

- `@langchain/langgraph` e `@langchain/core` estao instalados, mas o grafo ainda nao esta conectado ao runtime da aplicacao;
- `AiAgentModule` esta vazio e o processor de `ai-processing` apenas valida eventos;
- o agente WhatsApp legado permanece desativado por configuracao; tentar habilita-lo falha ate existir mudanca LangGraph validada;
- a resposta automatica atual usa o envio Meta especifico, sem o routing provider-aware ja existente no envio manual.

Destino aprovado para especificacao:

```text
WhatsApp ingress
  -> CortexEvent idempotente
  -> BullMQ ai-processing
  -> worker-ai
  -> LangGraph (schemas Zod/StateSchema)
  -> PostgreSQL checkpointer + AgentRun audit
  -> OutboundMessagingPort (Meta ou Evolution)
```

Regras:

- nodes e tools sao definidos por contratos TypeScript/Zod e testados isoladamente com estado artificial;
- o modelo permanece atras de `AiModelPort`, permitindo trocar Gemini sem reescrever a topologia do grafo;
- checkpoints LangGraph nao substituem registros de auditoria do dominio;
- efeitos externos exigem idempotencia e testes de retry/resume;
- tools sensiveis, como agenda ou cobranca, nao entram em producao sem specs e controles proprios.

## 11. Codigo morto removido nesta limpeza

Foram removidos do caminho operacional:

- proxy proxy legado;
- role Ansible de proxy legado;
- workflow externo de automacao WhatsApp;
- scripts de geracao/sync/probe desse workflow;
- docs historicos substituidos por esta documentacao;
- wrappers duplicados de repositories Supabase.

Se algum fluxo precisar ser recuperado, usar o historico Git, nao reintroduzir como runtime operacional.

## 12. Riscos prioritarios

| Prioridade | Risco | Acao |
| ---: | --- | --- |
| P0 | Secrets fora de controle | Usar GitHub Environments e rotacao. |
| P0 | Restore PostgreSQL e backup externo nao comprovados | Ensaiar em homologacao antes de provisionar producao. |
| P0 | Pipeline de imagem/API ainda nao comprovado em homologacao | Executar deploy com artefato CI, migrations e healthchecks antes do go-live. |
| P1 | WhatsApp service grande | Quebrar em use cases sem mudar contrato publico. |
| P1 | Worker AI placeholder e execucao HTTP legado | Enfileirar eventos e executar LangGraph somente em `worker-ai`. |
| P1 | Fluxos migrados sem E2E completo | Cobrir auth, clinic isolation e proibicao de trafego externo antes do cutover. |

## 13. Comandos de validacao

```bash
pnpm check
pnpm check:api
docker compose --env-file .env.local -f docker-compose.yml config --quiet
docker compose --env-file .env.homolog -f deploy/hostinger/docker-compose.yml config --quiet
docker compose --env-file .env.production -f deploy/hostinger/docker-compose.yml config --quiet
docker compose -f deploy/nginx/docker-compose.edge.yml config --quiet
```

Smokes:

```bash
curl -i http://localhost:3002/health
curl -i \
  -H "Authorization: Bearer ${DIAGNOSTICS_TOKEN}" \
  http://localhost:3002/health/diagnostics
```
