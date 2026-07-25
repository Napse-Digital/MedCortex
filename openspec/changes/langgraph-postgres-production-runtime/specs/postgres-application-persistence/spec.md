## ADDED Requirements

### Requirement: PostgreSQL is the application source of truth
The system SHALL store domain data required by Identity & Access, Clinic Operations, WhatsApp, Billing, and AI Conversation in a PostgreSQL database governed by versioned application migrations.

#### Scenario: Baseline starts a pre-production environment
- **WHEN** a new homolog or production database is provisioned before first go-live
- **THEN** migrations and seeds create all required tables, constraints, indexes, tenant rules and validation fixtures without importing Supabase records

#### Scenario: New domain data is introduced
- **WHEN** a feature requires a persistent domain structure
- **THEN** the change is delivered through a reviewed, versioned PostgreSQL migration and a bounded-context repository contract

### Requirement: Domain persistence is isolated behind ports
Application and domain services SHALL use persistence ports implemented by PostgreSQL adapters and SHALL NOT depend on Supabase client APIs after cutover.

#### Scenario: A WhatsApp conversation is loaded
- **WHEN** AI Conversation requests message history and clinic configuration
- **THEN** the use case obtains data through its repository port and not through `@supabase/supabase-js`

#### Scenario: The cutover is complete
- **WHEN** the application is approved for first production deployment
- **THEN** no backend or frontend runtime request requires a Supabase URL, service role key, anonymous key, REST endpoint, RPC, or Auth API

### Requirement: LangGraph checkpoint persistence is durable and separate from audit records when activated
Once the post-removal AI Conversation workstream is enabled, the system SHALL persist LangGraph checkpoints in PostgreSQL using a production checkpointer and SHALL retain business audit records as explicit domain records rather than treating checkpoints as the audit model.

#### Scenario: A graph run resumes after process interruption
- **WHEN** an `ai-processing` worker stops after a successful checkpoint and the run is resumed with its `thread_id`
- **THEN** LangGraph resumes from stored checkpoint state while the business run remains queryable in the AI Conversation audit model

#### Scenario: A conversational thread is identified
- **WHEN** the graph is invoked for a clinic conversation
- **THEN** it receives a stable tenant-scoped `thread_id` that contains no raw patient contact value

### Requirement: Persistent writes support idempotent processing
PostgreSQL adapters SHALL preserve deterministic event and outbound-message idempotency across retries, worker restarts, and graph replay.

#### Scenario: A duplicated provider webhook is received
- **WHEN** the same inbound message or event is delivered more than once
- **THEN** the system produces at most one effective conversation job and one outbound reply for its idempotency key
