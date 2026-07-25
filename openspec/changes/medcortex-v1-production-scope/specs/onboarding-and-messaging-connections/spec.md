## ADDED Requirements

### Requirement: Onboarding progress is persisted, idempotent and recoverable
Every onboarding transition SHALL have one canonical versioned state and SHALL complete on the server before the client advances.

#### Scenario: Completion persistence fails
- **WHEN** the final server transition returns an error or times out
- **THEN** the UI remains recoverable, exposes retry and does not navigate as completed

#### Scenario: Bootstrap hangs
- **WHEN** onboarding bootstrap exceeds the configured timeout
- **THEN** the request is aborted and the user receives retry and safe navigation options

### Requirement: WhatsApp providers are independently selectable
Evolution QR and Meta Cloud API SHALL have independent feature flags, configuration validation, connection status and webhook verification.

#### Scenario: Evolution is selected for initial rollout
- **WHEN** an authorized clinic starts connection
- **THEN** a QR session is created, status transitions are observable and Meta remains disabled unless its own capability is enabled

#### Scenario: Authenticated user sends a message
- **WHEN** a clinic user invokes the send use case
- **THEN** the user session authorizes the action while the internal drain token remains exclusive to worker/drain operations

