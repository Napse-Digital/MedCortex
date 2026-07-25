## Context

O backend atual e um monolito modular NestJS com API HTTP, Redis/BullMQ e entrypoint separado de workers. A arquitetura documentada define `HTTP/Webhook -> CortexEvent -> BullMQ -> worker -> provider adapter -> persistence`, com a fila `ai-processing`.

O baseline anterior a implementacao apresentava tres desvios relevantes para a decisao:

- `AiAgentModule` nao possui implementacao e o processor `ai-processing` apenas valida eventos.
- WhatsApp persiste filas e execucoes via `WhatsAppRepository`/Supabase e, quando habilitado, inicia `processQueuedConversationJobs` como tarefa de fundo no processo HTTP.
- O agente chama Gemini por `AiModelPort`, mas a resposta automatica chama uma funcao Meta especifica; o caminho manual ja diferencia Meta e Evolution.

No baseline, o Supabase nao era somente banco temporario: era usado pelo frontend para autenticacao e consultas/mutacoes diretas e pelo backend para Identity & Access, WhatsApp e Billing. Nao existem usuarios ou dados produtivos a preservar: registros atuais sao de teste e sao substituidos por migrations e seeds deterministicas PostgreSQL.

`@langchain/langgraph` e `@langchain/core` ja estao instalados e verificados no runtime Node do projeto. A documentacao oficial atual do LangGraph estabelece que execucao duravel requer checkpointer e `thread_id`, e que operacoes nao deterministicas ou com efeitos externos precisam ser isoladas para retomada consistente:

- https://docs.langchain.com/oss/javascript/langgraph/overview
- https://docs.langchain.com/oss/javascript/langgraph/persistence
- https://docs.langchain.com/oss/javascript/langgraph/durable-execution
- https://docs.langchain.com/oss/javascript/langgraph/test
- https://docs.langchain.com/langsmith/mask-inputs-outputs

### DDD context map

| Bounded context | Ownership | Depends on |
| --- | --- | --- |
| Identity & Access | identities, sessions, clinic membership, roles and authorization decisions | PostgreSQL identity projection and selected identity provider |
| Clinic Operations | clinics, services, patients, appointments and assistant configuration | Identity & Access for authorization |
| Messaging | WhatsApp connections, credentials, inbound/outbound messages and provider delivery status | Meta/Evolution adapters, Clinic Operations |
| AI Conversation | eligibility, graph thread, decision, approval state and business audit of agent runs | Messaging ports, Clinic Operations read ports, model port, PostgreSQL checkpointer |
| Billing | customers, subscriptions, invoices, entitlements and billing webhooks | Identity & Access/Clinic Operations identifiers, gateway adapters |
| Platform Operations | events, queues, worker health, migrations, observability and rollout flags | all contexts by operational contract only |

The ubiquitous language for this change uses `ConversationJob` for a business request to decide/respond, `GraphThread` for LangGraph state continuity, `AgentRun` for auditable business outcome, and `Checkpoint` for internal resumable graph state. These concepts MUST NOT be collapsed into one table or one responsibility.

## Goals / Non-Goals

**Goals:**

- Remove Supabase from auth, application data, browser code, secrets and deployment before the first go-live.
- Prepare AI Conversation for a later LangGraph workstream in `worker-ai`, driven by accepted events rather than HTTP background execution.
- Make future node and tool contracts specification-driven and individually testable with TypeScript/Zod.
- Persist domain data and LangGraph checkpoints in PostgreSQL under application-controlled migrations.
- Remove every runtime dependency on Supabase before first go-live, including frontend data access and Supabase Auth.
- Preserve tenant isolation, idempotency, auditability and operational rollback.
- Support Meta and Evolution behind outbound messaging ports.

**Non-Goals:**

- Deploy coding skills or the LangChain documentation MCP into patient-facing runtime.
- Enable autonomous calendar or payment actions before their separate specifications, idempotency and safety rules exist.
- Replace Gemini in the first graph release; the existing model port is retained so replacement remains a local adapter decision.
- Import Supabase credentials or test records, or build dual-write synchronization against Supabase.
- Use LangSmith tracing with raw clinical or patient content.

## Decisions

### 1. Defer LangGraph runtime until Supabase removal is proven

After the removal gate, `AI Conversation` will expose an application service compiled from a LangGraph workflow and consumed by the existing `worker-ai` process. Until then, implementation work is restricted to removing Supabase and establishing the authorized ports that a future graph may call.

Rationale: the repository already operates NestJS workers, BullMQ queues, deployment roles and health endpoints, but implementing graph runtime while identity and persistence still depend on Supabase expands the failure surface. Ports and local persistence must stabilize first.

Alternative considered: deploy Agent Server/LangSmith Deployment immediately. It provides managed graph persistence/runtime, but creates a second deployment and data boundary while authentication and persistence are being removed from Supabase. This can be reconsidered after the internal graph contract is stable.

### 2. Use specification-driven graph contracts in TypeScript

The graph state will be modeled through Zod/`StateSchema`, with typed contracts for:

- `ConversationRequested` input event;
- eligibility result;
- context/prompt input;
- model decision (`reply`, `handoff`, `ignore`, `error`);
- outbound message command/result;
- agent audit result and failure classification.

Every node will consume a declared slice of state plus explicit ports, and return schema-validated state updates. Prompt authors may change prompt implementation while preserving decision schemas; tool authors may implement ports while preserving command/result schemas.

Rationale: in this TypeScript project this supplies the benefits sometimes described with Pydantic in Python: isolated tests with artificial state, parallel work on nodes/tools, and provider substitution without graph rewrites.

Alternative considered: preserve the current monolithic `agent.ts` function and add LangGraph only as a wrapper. That would checkpoint an opaque operation and would not provide testable transitions or replay-safe side effects.

### 3. Separate domain audit from LangGraph checkpoints

PostgreSQL will store two distinct responsibilities:

- Context-owned domain tables, including messages, conversation jobs and `AgentRun` audit records.
- LangGraph checkpoint/store tables managed through the supported PostgreSQL checkpointer package.

A graph invocation receives a privacy-safe stable `thread_id`, for example a tenant-scoped hash derived from clinic, connection and contact identity. The raw contact identifier remains only in appropriately protected domain data.

Rationale: checkpoints are execution state and can contain replay data; audit data has business meaning, retention and access rules. Keeping them separate permits retention/redaction policies and future graph changes without corrupting audit history.

Alternative considered: treat current `whatsapp_agent_runs` as checkpoints. It records business snapshots but does not implement LangGraph state/resume semantics.

### 4. Move all persistent access behind bounded-context ports

Infrastructure adapters will be introduced for PostgreSQL while application code depends on ports, not Supabase APIs or SQL technology. The frontend will call authenticated CortexOS-API endpoints instead of performing table operations through the Supabase browser client.

Initial port boundaries:

- `IdentityAccessPort`: identities, credentials, sessions, invitations, password reset, memberships, roles and authorization.
- `ClinicOperationsPort`: clinics, services, patients, appointments, notifications and assistant configuration.
- `MessagingPort`: WhatsApp connections, credentials, inbound/outbound messages, webhook events and jobs.
- `BillingPort`: plans, subscriptions, invoices and entitlements.
- Future-only `AiModelPort`, `OutboundMessagingPort` and graph checkpoint factory, consumed after the removal gate.

Rationale: total Supabase removal is impossible while frontend code performs Supabase RLS-backed CRUD and auth directly. Ports make persistence replacement vertical by context and enforce aggregate ownership.

Alternative considered: point existing Supabase clients at another PostgreSQL service. The Supabase REST/Auth/RPC contract is itself the dependency being removed; it is not a database connection abstraction.

### 5. Keep PostgreSQL and Redis responsibilities distinct

PostgreSQL is the source of truth for domains, audit, identity projection and graph persistence. Redis/BullMQ remains transport for queued work, retries and transient cache; it is not authoritative application state.

Each inbound or outbound side effect receives a deterministic idempotency key. The existing unique-origin strategy for message replies will be preserved or strengthened in PostgreSQL. External send and future action tools are isolated in dedicated nodes/tasks with replay tests.

Rationale: queue retries and LangGraph replay create multiple execution attempts by design. Idempotency must be a domain invariant, not a best-effort worker behavior.

### 6. Operate first-go-live authentication inside CortexOS-API

Identity & Access owns email/password credentials hashed with Argon2id, opaque sessions stored hashed in PostgreSQL and issued as `HttpOnly`/`Secure` cookies, plus one-time invitation and password-reset tokens. Magic-link sign-in is deferred; its later addition must use the same identity and membership aggregates.

Rationale: there are no production accounts to migrate, so a local identity contract removes Supabase before first go-live and allows clinic authorization to remain in one bounded context.

Alternative considered: bridge or import Supabase Auth. This creates unnecessary runtime dependency and credential migration risk for test-only accounts.

`argon2` remains the password-hash package. The repository will explicitly allow its required pnpm build step, build the API image in CI, and execute an Argon2id hash/verify smoke inside the `node:22-alpine` image before deploy. Native dependency installation will not be performed on the VPS; a failed container smoke blocks release and triggers a separately approved alternative evaluation.

### 7. Operate PostgreSQL on the existing VPS with isolated environments

PostgreSQL uses SQL migrations and the `pg` driver. Homolog and production share the current VPS but run with distinct service instances, volumes, databases, roles and secrets. Homolog is provisioned first and production is created only after the removal gates pass. Encrypted off-VPS backups and a demonstrated restore are required before go-live.

Rationale: this follows the selected operational constraint while limiting accidental cross-environment access and enabling deterministic validation from seeds.

### 8. Documentation-driven workflow for architecture questions

Every architectural question about LangGraph or a provider will be answered through the following spec workflow:

1. State the decision question and production consequence, such as whether a node can resume safely after a provider timeout.
2. Locate repository evidence using source, migrations, dependency manifests, deployment definitions and tests; record the file/behavior, not only a narrative document.
3. Query current official documentation through the configured LangChain Docs MCP or official URL and record the page URL and package/runtime assumption.
4. Create or update the capability requirement and executable scenarios before selecting implementation.
5. Map the gap as `requirement -> existing evidence -> missing behavior -> test -> rollout gate`.
6. Implement only through OpenSpec tasks, and mark each task complete only with its specified verification.
7. Re-run the investigation when package versions, provider contracts, identity architecture or production deployment changes.

This workflow resolves conflicting information by precedence: executable production evidence, approved project specs, official current vendor documentation, then local guidance/skills.

## Risks / Trade-offs

- [Existing Supabase behavior is only partially described by local migrations] -> Inventory runtime usage and reproduce required behavior through PostgreSQL contract tests and seeds, without importing test records.
- [Local authentication can weaken tenant isolation] -> Hash credentials/tokens, issue secure cookies, enforce CSRF/origin and test every membership/role boundary before go-live.
- [Same-VPS PostgreSQL shares host failure with the app] -> Isolate environments, maintain encrypted off-VPS backups and demonstrate restore before production provisioning.
- [Graph checkpoints may retain sensitive conversation content] -> Minimize graph state, define retention and access rules, hash thread identifiers and redact/disable external tracing until approved.
- [Replay can repeat sends or future tools] -> Isolate side effects, persist result/idempotency and exercise kill/resume tests for each external action.
- [Moving frontend CRUD to API increases initial scope] -> Migrate by bounded-context vertical slices with endpoint contracts, preserving user-visible behavior before Supabase removal.
- [A single PostgreSQL deployment becomes critical infrastructure] -> Add backups, restore tests, monitoring, connection pooling, schema migration procedure and recovery runbooks before production enablement.

## Migration Plan

### Phase 0: Evidence baseline and fixed decisions

- Inventory each Supabase dependency and classify it as replace or remove.
- Capture only required behavior from current schema/RPC/Auth access; records are test data and are not imported.
- Record ADRs: same-VPS isolated PostgreSQL using SQL/`pg`; CortexOS-owned Argon2id/cookie authentication; no dual-write and seed-based homolog validation.
- Approve this OpenSpec capability set and acceptance tests before runtime implementation.

Exit gate: every Supabase dependency has a mapped owner and replacement plan; no unexplained table/RPC/auth reliance remains.

### Phase 1: PostgreSQL platform and domain ports

- Provision isolated PostgreSQL for homolog first, with backup/restore checks and least-privilege roles; leave production unprovisioned until gates pass.
- Create versioned SQL baseline, deterministic seeds and PostgreSQL adapters through `pg`.
- Introduce ports and PostgreSQL adapters for Identity & Access, Clinic Operations, Messaging and Billing.
- Add contract tests and API-only frontend access.

Exit gate: migrated context data can be compared with source data and all new writes are idempotently testable.

### Phase 2: Supabase-free identity and frontend

- Implement Argon2id credentials, opaque cookie sessions, invitation/reset tokens and clinic authorization.
- Replace browser Supabase auth/table/RPC access with CortexOS-API operations.
- Remove SDK, Supabase env/secrets and deployment configuration after tests prove no runtime dependency.

Exit gate: homolog operates solely with PostgreSQL/auth API and cannot make a Supabase network request.

### Phase 3: Durable LangGraph runtime after removal

- Start only after the Supabase-free gate is complete; add the supported PostgreSQL checkpointer dependency and setup migration executed once as a deployment step.
- Implement Zod state/contracts and graph nodes: load context, validate eligibility, produce model decision through `AiModelPort`, persist audit, dispatch via `OutboundMessagingPort`, finalize result.
- Replace placeholder `ai-processing` worker behavior with graph execution; make WhatsApp ingestion enqueue `CortexEvent` work rather than starting model work in the HTTP process.
- Pass graph/model/checkpointer configuration to `worker-ai`, with health and metrics.

Exit gate: contract, routing, checkpoint/resume, provider dispatch and duplicate-prevention tests pass with flags disabled by default.

### Phase 4: Production provisioning

- Execute clean provisioning and restore rehearsal from homolog backup.
- Provision isolated production PostgreSQL only after auth/API/removal gates pass.
- Perform first go-live without Supabase credentials, package or network access.

Exit gate: defined SLO, duplication, privacy, reconciliation and incident-response checks remain within approved thresholds.

Rollback: prior to first go-live, reset homolog from seeds or restore PostgreSQL backups. After go-live, rollback uses only prior PostgreSQL-compatible application images and database restoration; no Supabase path remains available.

## Open Questions

- What patient/clinical data retention and tracing policy permits future LangGraph checkpoint content and optional LangSmith observability?
- Which SMTP provider credentials will be supplied for invitation/reset delivery before first go-live?
