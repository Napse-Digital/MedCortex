## ADDED Requirements

### Requirement: Conversation decisions execute as queued LangGraph work
The AI Conversation bounded context SHALL process eligible inbound WhatsApp messages through a `CortexEvent` in the `ai-processing` queue consumed by `worker-ai`, rather than invoking the model from the HTTP request process.

#### Scenario: Eligible inbound message is accepted
- **WHEN** WhatsApp ingestion persists an eligible inbound message
- **THEN** it publishes a deterministic `ai-processing` event and acknowledges HTTP without waiting for an LLM response

#### Scenario: AI worker processes the event
- **WHEN** `worker-ai` consumes an accepted event
- **THEN** it invokes the compiled LangGraph workflow and records its business result

### Requirement: Graph state and node contracts are specification-driven
The graph SHALL define input, state transitions, decisions, and tool results through validated TypeScript/Zod contracts so each node can be executed and tested with artificial state independently of preceding nodes or an LLM.

#### Scenario: Validator node is unit-tested
- **WHEN** a test invokes the validator with a valid or invalid artificial graph state
- **THEN** the node result is asserted without invoking a model, message provider, or database service not declared as its dependency

#### Scenario: Prompt development and tool development occur in parallel
- **WHEN** a prompt node and an external-action tool are developed independently
- **THEN** both conform to the same approved state and tool result schemas and can be integrated without changing their contract

### Requirement: Model provider is substitutable
Model invocation SHALL be performed through `AiModelPort` or an equivalent domain port whose output is parsed into the approved decision schema, not through model-specific state fields or graph routing.

#### Scenario: Gemini is replaced by another model
- **WHEN** a new model adapter returns decisions that satisfy the approved contract
- **THEN** graph topology, domain decisions, and downstream nodes require no behavioral rewrite

### Requirement: Graph execution is recoverable without duplicate effects
The graph SHALL be compiled with PostgreSQL checkpoint persistence, invoked with a stable `thread_id`, and isolate model calls and outbound integrations in replay-safe nodes or tasks.

#### Scenario: Failure occurs after decision persistence but before message completion
- **WHEN** a worker resumes a failed run or retries its queue job
- **THEN** the graph reuses persisted progress and outbound idempotency prevents a duplicate patient message

#### Scenario: A side-effecting action is added
- **WHEN** a node sends a message, changes a schedule, creates a payment action, or invokes another external API
- **THEN** it declares an idempotency key and a retry/resume test before it can be enabled in production

### Requirement: Outbound messaging honors the selected provider
An AI reply SHALL be dispatched through an outbound messaging port that selects the active connection provider, including Meta and Evolution, rather than calling a Meta-only send function.

#### Scenario: Evolution conversation is answered
- **WHEN** an eligible message belongs to an active Evolution connection and the graph chooses `reply`
- **THEN** the response is sent through the Evolution adapter and audited with the same domain outcome as a Meta response

### Requirement: Unsupported or sensitive actions are not automatically enabled
The initial production graph SHALL restrict autonomous behavior to specified messaging decisions until external action tools and any required approval workflow have their own approved specifications and persistence tests.

#### Scenario: Scheduling tool is not production-ready
- **WHEN** calendar write adapters are incomplete or unapproved
- **THEN** the graph does not autonomously create or modify an appointment

