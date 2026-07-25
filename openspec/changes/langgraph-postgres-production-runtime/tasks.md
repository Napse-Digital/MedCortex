## 1. Baseline e especificacoes para retirada

- [x] 1.1 Confirmar `cortexos-api`, frontend Vite, compose e workflows como superficies atuais da retirada antes do primeiro go-live.
- [x] 1.2 Registrar que nao ha dados/usuarios produtivos a migrar; dados Supabase existentes sao descartados e substituidos por seeds PostgreSQL.
- [x] 1.3 Criar inventario inicial de usos Supabase em auth, repositories, frontend, env/deploy e dependencia, com classificacao de substituicao/remocao.
- [x] 1.4 Registrar ADRs para PostgreSQL isolado na VPS e autenticacao local por senha/sessao.
- [x] 1.5 Fixar ports por dominio e politica `argon2`: allowlist consciente, build de imagem em CI e smoke Alpine bloqueante.

## 2. Fundacao PostgreSQL de baixo risco

- [x] 2.1 Configurar `DATABASE_URL`, pool/transacao `pg`, healthcheck e runner de migrations/seeds.
- [x] 2.2 Criar migrations SQL versionadas para Identity & Access, Clinic Operations, Billing e Messaging.
- [x] 2.3 Criar seeds deterministicos apenas para desenvolvimento/homologacao.
- [x] 2.4 Adicionar PostgreSQL isolado por ambiente a compose/env contracts.
- [x] 2.5 Implementar scripts/runbook de backup criptografado off-VPS e restore restrito a homologacao.
- [ ] 2.6 Executar backup e restore controlado em homologacao, registrando evidencia.
- [x] 2.7 Configurar allowlist de build `argon2` e smoke Argon2id no runtime Alpine em CI.
- [x] 2.8 Configurar a transferencia de imagens construidas/smoke-testadas pela CI e remover build nativo da API na VPS.

## 3. Ports por dominio e autenticacao local

- [x] 3.1 Definir `IdentityAccessPort`, `ClinicOperationsPort`, `BillingPort` e `MessagingPort`; application/domain nao podem importar Supabase ou `pg`.
- [x] 3.2 Implementar adapter PostgreSQL de Identity & Access com Argon2id, sessoes opacas hash, convites, reset, SMTP e autorizacao por clinica.
- [x] 3.3 Expor `/auth/bootstrap`, login/logout/session, invitations, password reset e revogacao com cookie seguro e protecao CSRF/origin.
- [x] 3.4 Migrar Team/autorizacao para `IdentityAccessPort`, converter `AuthContext` e adicionar telas de convite/reset.

## 4. Clinic Operations API-first

- [x] 4.1 Implementar adapter PostgreSQL e endpoints explicitos de clinicas, pacientes, servicos, agenda, notificacoes e configuracao do assistente.
- [x] 4.2 Substituir consultas/mutacoes frontend diretas e RPC de onboarding por clientes CortexOS-API.
- [ ] 4.3 Cobrir cenarios de leitura/mutacao e isolamento por `clinicId` com contract/integration tests contra seeds.

## 5. Billing, Messaging e descomissionamento

- [x] 5.1 Implementar adapters PostgreSQL de Billing e Messaging preservando entitlements e chaves de idempotencia.
- [x] 5.2 Migrar fluxos HTTP/workers de Billing/WhatsApp e impedir habilitacao do agente legado antes de LangGraph.
- [x] 5.3 Remover repositories/integracoes Supabase, cliente frontend, dependencia, env/secrets e configuracao de deploy.
- [x] 5.4 Adicionar gate CI de zero import ou variavel Supabase em runtime/build/deploy.
- [ ] 5.5 Adicionar E2E que bloqueie requests a dominios Supabase no browser.

## 6. Verificacao e primeiro go-live

- [ ] 6.1 Validar migrations/seeds em banco limpo, backup/restore homolog e isolamento de roles/secrets por ambiente.
- [ ] 6.2 Validar auth local, CSRF/origin, convites/reset, isolamento multi-clinica e smoke Argon2id da imagem.
- [ ] 6.3 Executar homolog Supabase-free e provisionar producao somente apos os gates; rollback usa apenas PostgreSQL/imagens anteriores.

## 7. Workstream posterior: LangGraph

- [ ] 7.1 Apos o gate final, propor/implementar AI Conversation com LangGraph, checkpointer PostgreSQL e `worker-ai`.
- [ ] 7.2 Garantir que nodes usem somente use cases/tools autorizados sobre os ports por dominio, nunca SQL/adapters diretos.
- [ ] 7.3 Especificar e testar retomada/idempotencia para Meta/Evolution antes de habilitar respostas automaticas.
