## Why

No baseline desta mudanca, a API NestJS ja possuia eventos, filas e workers compativeis com LangGraph, mas dados e autenticacao dependiam diretamente do Supabase. Como a aplicacao ainda nao possui usuarios ou dados de producao, a dependencia e retirada antes do primeiro go-live por uma base PostgreSQL limpa, seeds deterministicas e autenticacao propria da CortexOS-API.

## What Changes

- Preparar, como workstream posterior ao gate de retirada, a orquestracao de conversas com LangGraph dentro do bounded context de AI Conversation, executada pelo `worker-ai` e persistida em PostgreSQL.
- Definir posteriormente contratos de estado e de nodes com Zod/TypeScript para teste isolado, desenvolvimento paralelo de prompts/tools e substituicao do modelo via `AiModelPort`.
- Migrar persistencia de Identity & Access, Clinic Operations, WhatsApp e Billing das chamadas Supabase para repositories/ports PostgreSQL com SQL versionado e driver `pg`.
- Substituir Supabase Auth por email/senha Argon2id, sessoes opacas em cookie `HttpOnly` e convite/reset por token unico administrados pela CortexOS-API.
- Manter `argon2` como biblioteca validada na imagem Docker Alpine construida em CI; bloqueios de script do pnpm sao tratados por allowlist explicita de supply chain, nao como conclusao de vulnerabilidade.
- Descartar dados e contas de teste do Supabase; validar homologacao com seeds PostgreSQL representativas, sem dual-write nem importacao de credenciais.
- **BREAKING** Remover acesso direto do frontend ao Supabase; dados autenticados passam a ser obtidos e alterados via CortexOS-API.
- **BREAKING** Remover `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` e a dependencia `@supabase/supabase-js` apos cutover validado.
- Implantar PostgreSQL self-hosted na mesma VPS com instancias/volumes/roles/secrets isolados por ambiente, migrations versionadas, backups/restores e gate de zero dependencia Supabase.

## Capabilities

### New Capabilities

- `postgres-application-persistence`: Persistencia PostgreSQL versionada para dados de dominio, auditoria e checkpoints LangGraph, sem dependencia Supabase.
- `identity-access-migration`: Autenticacao e autorizacao multi-clinica fornecidas sem Supabase Auth nem tokens Supabase no frontend.
- `langgraph-conversation-orchestration`: Workstream posterior de processamento duravel de conversas por grafo, fila e worker, habilitado apenas depois da ausencia operacional de Supabase.
- `production-cutover-assurance`: Migracao, validacao, rollout, observabilidade e descomissionamento verificavel do Supabase e do runtime legado de IA.

### Modified Capabilities

- Nenhuma especificacao OpenSpec existente foi encontrada; os comportamentos atuais serao capturados nas novas capacidades antes da implementacao.

## Impact

- Backend: `cortexos-api/src/modules/whatsapp`, `ai-agent`, `workers`, `queues`, `auth`, `team`, `billing`, `infrastructure` e integracoes.
- Frontend: o client removido `src/lib/supabase.ts`, `src/contexts/AuthContext.tsx`, hooks e paginas convertidas para CortexOS-API.
- Dados: dados Supabase existentes sao apenas de teste e serao descartados; o comportamento relevante sera reconstruido por migrations e seeds PostgreSQL.
- Runtime: PostgreSQL, Redis/BullMQ, `worker-ai`, secrets, compose/CI/CD, migrations, backups e runbooks.
- Dependencias planejadas: `@langchain/langgraph-checkpoint-postgres` e driver PostgreSQL; `@langchain/langgraph` e `@langchain/core` ja estao instalados.
