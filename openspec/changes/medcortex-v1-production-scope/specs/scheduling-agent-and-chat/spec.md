## ADDED Requirements

### Requirement: Appointment actions use shared domain use cases
Dashboard, Agenda, WhatsApp agent and Chat SHALL invoke the same validated and idempotent scheduling use cases.

#### Scenario: Dashboard creates a consultation
- **WHEN** the user submits “Nova consulta”
- **THEN** the appointment is validated, persisted once and appears in Dashboard and Agenda without a full reload

#### Scenario: Provider retry repeats an action
- **WHEN** a scheduling command with the same idempotency key is retried
- **THEN** the original result is returned and no duplicate appointment or notification is created

### Requirement: The operational agent has bounded tools
The agent SHALL only use authorized tools for availability, scheduling, confirmation, rescheduling and cancellation, and SHALL record actor, channel, arguments, result and handoff.

#### Scenario: Clinical advice is requested
- **WHEN** a patient or professional asks for diagnosis, prescription or clinical decision
- **THEN** the agent declines that action and routes to an appropriate human workflow

### Requirement: Chat is a real conversation module
The product SHALL provide an internal Chat interface that shares the agent core and scheduling tools without exposing prompt configuration as the conversation experience.

#### Scenario: User schedules from Chat
- **WHEN** an authorized user confirms an appointment action in Chat
- **THEN** the shared scheduling use case executes and an auditable result is rendered in the conversation

