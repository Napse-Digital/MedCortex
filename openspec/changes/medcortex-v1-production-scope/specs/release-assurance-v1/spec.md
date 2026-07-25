## ADDED Requirements

### Requirement: Critical flows have automated release evidence
CI SHALL verify type safety, contracts, migrations, clean database seed, tenant isolation, auth/CSRF, module flows, provider signatures, idempotency, accessibility and production builds.

#### Scenario: Critical coverage is missing
- **WHEN** a pull request changes a critical flow without its required tests
- **THEN** the release gate fails or the feature remains disabled

### Requirement: Public health and logs minimize disclosure
Public liveness SHALL reveal only service availability; detailed configuration and provider diagnostics SHALL require authenticated operational access and logs SHALL redact sensitive content.

#### Scenario: Public health is requested
- **WHEN** an unauthenticated caller requests liveness
- **THEN** no queue topology, provider configuration, secret status or internal role is returned

### Requirement: Vercel is homologation-only
Vercel SHALL be configured and documented only for homologation, while production uses the approved self-hosted promotion path.

#### Scenario: Production environment is selected on Vercel
- **WHEN** a deployment attempts to use production aliases or secrets
- **THEN** policy and CI block the deployment

### Requirement: Optional cookies require informed consent
Landing page analytics or other optional storage SHALL remain disabled until the user records consent by category and can later revise it.

#### Scenario: User rejects optional cookies
- **WHEN** consent is declined
- **THEN** necessary session behavior remains available and optional scripts/storage are not initialized

