## ADDED Requirements

### Requirement: Current-state discovery precedes removal
The project SHALL maintain an evidence-backed removal inventory that maps every Supabase data access, authentication operation, RPC, policy, schema object, environment variable, and deployment dependency to its PostgreSQL/API replacement or deletion.

#### Scenario: Undocumented current schema dependency is found
- **WHEN** a runtime query references an object absent from checked-in migrations
- **THEN** behavior characterization and equivalent PostgreSQL seed/contract coverage are required before removal tasks for that bounded context may complete

### Requirement: Rollout is controlled by verifiable release gates
The system SHALL introduce PostgreSQL removal work through homolog validation before first go-live; LangGraph activation remains a subsequent gated workstream.

#### Scenario: Homolog Supabase-free validation succeeds
- **WHEN** end-to-end tests demonstrate local auth, API-only frontend access, PostgreSQL persistence, backup/restore and zero Supabase runtime calls
- **THEN** the first production deployment may be provisioned using an isolated PostgreSQL instance and no Supabase secrets

#### Scenario: Homolog validation fails
- **WHEN** authentication, authorization, persistence, privacy or removal gates fail
- **THEN** first production deployment is blocked while PostgreSQL migrations or API contracts are corrected

### Requirement: Observability protects sensitive clinic and patient data
Production telemetry SHALL report run, queue, provider, decision, latency, retry, and failure information while excluding or redacting message contents, credentials, patient identifiers, and clinic-sensitive prompts.

#### Scenario: Trace export is enabled
- **WHEN** LangSmith or another tracing backend receives agent traces
- **THEN** input/output masking or conditional tracing is configured and verified before any production traffic is traced

### Requirement: Supabase is removed only after proof of independence
The system SHALL remove Supabase packages, secrets, configurations, migrations-as-runtime-dependencies, and network access only after data reconciliation, identity validation, runtime search, and monitoring demonstrate zero required use.

#### Scenario: Final decommission gate runs
- **WHEN** removal is proposed
- **THEN** CI and deployment verification fail if application source, built assets, configuration, or containers still reference Supabase runtime credentials or clients

### Requirement: Critical removal behavior is covered by automated verification
Before first go-live, CI SHALL test contract validation, authorization isolation, migration/seed recreation, idempotent external effects, queue/worker execution, provider routing, removal of Supabase runtime access, and privacy controls. LangGraph routing and checkpoint-resume verification SHALL become release gates only when the subsequent AI Conversation workstream is activated.

#### Scenario: A later graph contract is modified
- **WHEN** a pull request changes state schemas, node output schemas, tool contracts, or graph topology
- **THEN** its required unit and integration tests execute and block release on failure
