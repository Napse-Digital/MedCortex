## Why

O MedCortex já possui uma landing page, autenticação própria, PostgreSQL, CRUD de clínica, serviços, pacientes e agenda, além de adapters de WhatsApp e billing. A auditoria anterior a esta proposta mostrou, porém, que o produto ainda não forma uma versão 1.0 segura e coerente: o diretório `.git` está vazio, os builds de contêiner não reproduzem o workspace, faltam limites contra abuso no login, o banco permite referências cruzadas entre clínicas, o onboarding pode ficar preso ou concluir apenas no navegador, e várias telas afirmam integrações ou controles de segurança que não existem.

A versão 1.0 precisa ser organizada como uma sequência de entregas isoladas por branch/worktree, com gates verificáveis de segurança, dados, experiência e operação. Esta mudança transforma os requisitos de Dashboard, Onboarding, Agenda, Serviços, Chat, Financeiro, Configurações, WhatsApp, OAuth/Google Calendar e landing page em um plano executável.

## What Changes

- Criar um repositório Git privado novo como marco P0, após inventário de segredos e baseline reproduzível, e estabelecer `main`, `homolog`, proteção de branches e worktrees por módulo.
- Corrigir primeiro integridade multi-tenant, build/CI/CD, autenticação, rate limiting, headers, logs, auditoria, cookies e gestão de segredos.
- Substituir a flag monolítica de módulos congelados por flags independentes e autorizadas pelo backend.
- Padronizar o shell autenticado, container, tipografia, temas, logo, sidebar recolhível e navegação móvel.
- Corrigir o onboarding como máquina de estados persistida, recuperável e idempotente, incluindo WhatsApp por QR Code com Evolution e Meta Cloud API mantida por feature flag.
- Tornar Dashboard, Serviços e Agenda funcionais e verificáveis, com criação de consulta compartilhada entre Dashboard e Agenda.
- Criar o módulo Chat para o mesmo agente operacional que agenda, confirma, remarca e cancela consultas, responde dúvidas operacionais e auxilia o profissional sem atuar como agente clínico.
- Criar Financeiro como domínio operacional da clínica, separado do billing da assinatura SaaS.
- Implementar a fundação OAuth do Google com Authorization Code, PKCE/state, tokens cifrados no servidor, revogação e status real; sincronização de eventos do Google Calendar permanece desabilitada até mudança posterior.
- Reconstruir Configurações com perfil da clínica em hierarquia vertical, três temas, assinatura, integrações e equipe condicionada ao plano.
- Adicionar consentimento de cookies à landing page e remover afirmações não comprovadas de segurança, conformidade ou funcionalidade.
- Definir testes e gates de promoção para homologação e produção, mantendo Vercel apenas como ambiente de homologação.

## Capabilities

### New Capabilities

- `repository-delivery-governance`: bootstrap do repositório novo, branches, worktrees, CI, promoção e rastreabilidade.
- `platform-security-and-oauth`: autenticação, tenant isolation, cookies, rate limiting, headers, auditoria, OAuth e tokens.
- `authenticated-ui-shell-settings`: shell, sidebar, tokens visuais, temas, configurações, equipe e estados reais de integrações.
- `onboarding-and-messaging-connections`: onboarding recuperável e conexão WhatsApp por provider/QR Code.
- `scheduling-agent-and-chat`: agenda, agente operacional, ferramentas autorizadas e chat.
- `clinic-operations-v1`: Dashboard, Serviços e Financeiro operacional.
- `release-assurance-v1`: testes, observabilidade, backup/restore e gates de go-live.

### Modified Capabilities

- Nenhuma especificação canônica existe ainda em `openspec/specs`. A mudança anterior de retirada do Supabase permanece como contexto histórico não arquivado; esta proposta cria os contratos v1 sem modificar silenciosamente seus deltas.

## Impact

- Frontend: `apps/medcortex-web`, landing page, shell autenticado, onboarding, Dashboard, Agenda, Serviços, Chat, Financeiro e Configurações.
- Backend: `apps/medcortex-api`, Identity & Access, Clinic Operations, Messaging, AI Conversation, Billing, OAuth/Calendar, filas, health e logs.
- Dados: novas constraints multi-tenant, normalização de área/especialidade, audit log, consentimento, OAuth e Financeiro.
- Operação: novo repositório, CI/CD, worktrees, Vercel de homologação, produção self-hosted, migrações, backups e rollback.
- Contratos: flags por capacidade, ações idempotentes do agente, status reais de integração e autorização por plano.
- Legal/privacidade: consentimento de cookies, revisão de claims da landing, minimização de dados e revisão jurídica dos termos antes do go-live.
