## Context

O sistema é um monolito modular NestJS com frontend React/Vite, PostgreSQL, Redis/BullMQ e adapters de provider. A autenticação atual já usa Argon2id e sessões opacas em cookies, mas a superfície de produto ainda mistura funcionalidades reais, placeholders e módulos congelados.

A auditoria de 2026-07-25 encontrou:

- `.git` existe como diretório vazio e não há histórico Git utilizável;
- o compose e os Dockerfiles não representam corretamente o workspace `apps/*`/`packages/*`;
- a aplicação não possui Chat nem Financeiro operacional;
- Google Calendar exibe “Sincronizado”, mas o adapter de eventos responde `501` e não existe armazenamento OAuth;
- o onboarding pode bloquear indefinidamente ou divergir entre estado local e banco;
- `appointments` pode referenciar paciente/serviço de outra clínica;
- login e recuperação de senha não possuem proteção explícita contra abuso;
- UI afirma 2FA, auto-logout, criptografia ponta a ponta e conformidade total sem evidência;
- a flag única de módulos congelados acopla integrações independentes.

## Goals / Non-Goals

**Goals**

- Entregar uma v1 operacional, segura e auditável para clínica, equipe e agente.
- Tratar isolamento de clínica e autorização como invariantes também no banco.
- Permitir Evolution inicialmente e manter Meta Cloud API selecionável por flag.
- Permitir conectar/desconectar Google com OAuth seguro sem prometer sincronização de calendário.
- Implementar cada vertical em branch/worktree próprio após um baseline Git confiável.
- Manter Vercel exclusivamente para homologação.

**Non-Goals**

- Diagnóstico, prescrição ou aconselhamento médico por IA.
- Sincronização bidirecional de eventos do Google Calendar na v1.
- Armazenar tokens OAuth em JWT, `localStorage`, `sessionStorage` ou cookies legíveis pelo JavaScript.
- Colocar acesso direto a SQL ou adapters de provider nas ferramentas do agente.
- Declarar certificação LGPD/CFM, criptografia ponta a ponta ou 2FA antes de implementação e validação.
- Importar automaticamente o bundle Git encontrado no workspace sem revisão explícita.

## Decisions

### 1. Git e release são a primeira dependência

O diretório atual será inicializado como repositório novo privado somente após um scan de segredos, inventário do baseline e validação de build/teste. `main` representa código promovível, `homolog` recebe promoção controlada e cada módulo usa `feature/<dominio>-<objetivo>` em worktree separado.

O primeiro commit será marcado com tag de baseline auditado. Proteções exigirão CI, revisão e proibição de force-push. O bundle existente será tratado como artefato não confiável até validação manual.

### 2. Flags são independentes e server-authoritative

A flag monolítica será substituída por capacidades independentes, no mínimo:

- `whatsapp_evolution`;
- `whatsapp_meta`;
- `ai_agent`;
- `chat`;
- `finance`;
- `google_oauth`;
- `google_calendar_sync`;
- `subscription_billing`.

O backend decide a capacidade efetiva considerando ambiente, configuração, plano e saúde do provider. O frontend apenas renderiza o estado informado pela API.

### 3. O agente opera por casos de uso autorizados

O agente recebe ferramentas estreitas para consultar disponibilidade, criar, confirmar, remarcar e cancelar agendamentos. Cada ferramenta:

- valida clínica, ator, escopo e regras de horário;
- persiste idempotency key;
- produz audit log;
- retorna resultado estruturado;
- não expõe repositories, SQL ou credenciais;
- permite handoff humano e bloqueia assunto clínico.

O mesmo núcleo atende WhatsApp e Chat interno. O runtime SLM/LLM é adapter substituível; LangGraph pode orquestrar o fluxo desde que respeite os mesmos contratos.

### 4. OAuth não usa JWT como cofre

Google usa Authorization Code com PKCE quando aplicável, `state` de uso único, redirect URI exata, escopos mínimos e callback server-side. Access/refresh tokens são cifrados com envelope encryption no PostgreSQL, nunca devolvidos ao browser e nunca colocados em JWT.

Sessões continuam opacas e revogáveis em cookie `HttpOnly`, `Secure` e `SameSite`. Se JWT for introduzido futuramente, será curto, rotacionado e limitado à identidade, sem tokens de terceiros ou dados clínicos.

### 5. Integridade multi-tenant é aplicada em duas camadas

Controllers/use cases verificam membership e permissionamento. O banco adiciona FKs compostas `(resource_id, clinic_id)` para paciente, serviço e profissional em agendamentos, além de constraints de status, duração e intervalos. Testes negativos de acesso cruzado bloqueiam release.

### 6. Onboarding é uma máquina de estados persistida

O estado válido é versionado e monotônico. Cada transição é idempotente e concluída em uma operação de domínio; a navegação só ocorre após confirmação do backend. Bootstrap possui timeout, retry, cancelamento e tela de recuperação. WhatsApp é uma etapa independente que pode ser retomada.

### 7. Financeiro não é Billing

`Financeiro` representa receitas, despesas, categorias, competência, pagamento e vínculo opcional com consulta/serviço. `Billing` representa plano e cobrança da assinatura MedCortex. Os domínios, tabelas, permissões e itens de menu não serão misturados.

### 8. UI usa um shell e tokens únicos

O app autenticado terá `AppContainer`, escala tipográfica, espaçamentos, estados de card/botão e três temas canônicos: claro, escuro e verde floresta. A sidebar usa a logo existente, é recolhível e possui alternativa móvel. Estados de integração e segurança sempre vêm de dados reais.

## Delivery sequence

1. Bootstrap Git e baseline reproduzível.
2. Integridade de dados, segurança, CI/CD e observabilidade.
3. Shell, Configurações e normalização de equipe.
4. Dashboard e Serviços.
5. Onboarding e conexões WhatsApp.
6. Agenda, ferramentas do agente e Chat.
7. Financeiro.
8. OAuth Google e UI de conexão; sync continua off.
9. Consentimento de cookies, revisão legal/claims e hardening de release.

Worktrees de fases dependentes são criados a partir de um `main` atualizado, evitando branches long-lived concorrentes sobre o mesmo schema.

## Risks / Trade-offs

- [Evolution API não oficial pode sofrer bloqueio ou quebra] -> consentimento contratual, observabilidade, circuit breaker, rate limit e fallback Meta atrás de flag.
- [Agente pode executar ação incorreta ou duplicada] -> ferramentas estreitas, idempotência, confirmação, audit log e handoff.
- [Novas constraints revelam dados legados inválidos] -> migration de diagnóstico, normalização e bloqueio antes da constraint.
- [Financeiro expande o escopo] -> limitar v1 a ledger operacional essencial, sem contabilidade fiscal.
- [OAuth aumenta a superfície de segredo] -> tokens cifrados, rotação, escopos mínimos, revogação e teste de callback/state.
- [Múltiplos worktrees geram drift de migration] -> serializar mudanças de schema e rebasear cada vertical sobre o gate de dados.
- [Claims atuais geram risco jurídico] -> remover ou qualificar até validação jurídica/técnica.

## Migration Plan

### Gate P0 — baseline

- criar o Git novo e privado;
- confirmar que nenhum `.env*`, certificado, dump ou token entra no commit;
- corrigir Docker/workspace e provar build, typecheck, migrations e testes;
- proteger branches e configurar CI.

### Gate P1 — segurança e dados

- constraints multi-tenant e testes de isolamento;
- rate limiting, trusted proxy, headers, redaction e health público mínimo;
- audit log, sessões e política OAuth;
- backup/restore em homologação.

### Gate P2 — produto

- entregar verticais na sequência definida, sempre por feature flag;
- executar testes unitários, integração, contrato, E2E e acessibilidade por módulo;
- homologar com dados sintéticos e providers sandbox.

### Gate P3 — go-live

- Vercel não contém produção;
- imagem/artifact promovido é o mesmo validado em homologação;
- migração, backup, restore e rollback ensaiados;
- claims, termos, privacidade e cookies revisados;
- nenhuma feature com estado falso ou provider não configurado aparece como ativa.

Rollback usa a imagem anterior compatível e migrations forward-fix. Flags desligam provider/agente sem derrubar Agenda manual.

## Open Questions

- Qual SLM/modelo será o adapter inicial e quais dados podem sair da infraestrutura controlada?
- Qual política de retenção será adotada para conversas, checkpoints e audit logs?
- Quais categorias e relatórios mínimos definem o Financeiro v1 além do ledger operacional?
- Qual provedor de e-mail e qual domínio final serão usados em produção?
- Quem aprovará termos, privacidade, base legal e uso da Evolution API antes do go-live?

