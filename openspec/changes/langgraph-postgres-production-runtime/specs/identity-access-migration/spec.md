## ADDED Requirements

### Requirement: Authentication operates independently of Supabase
The system SHALL authenticate users through CortexOS-API-owned email/password credentials hashed with Argon2id and opaque server-side sessions delivered by secure HttpOnly cookies.

#### Scenario: A user signs in after migration
- **WHEN** a registered user submits valid email and password
- **THEN** the frontend receives an application-supported authenticated session without loading the Supabase JavaScript client

#### Scenario: Frontend configuration is deployed
- **WHEN** a production frontend build is created after cutover
- **THEN** it requires no `VITE_SUPABASE_URL` or `VITE_SUPABASE_ANON_KEY`

### Requirement: Clinic authorization semantics survive migration
The Identity & Access bounded context SHALL enforce membership, role, plan entitlement, and clinic isolation through backend authorization policies whose expected behavior is specified before user migration.

#### Scenario: Member accesses an authorized clinic
- **WHEN** an authenticated member requests a permitted clinic operation
- **THEN** the API authorizes it using migrated membership and role information with equivalent granted behavior

#### Scenario: Member accesses another clinic
- **WHEN** an authenticated user requests data for a clinic without membership
- **THEN** the API denies access and exposes no data from that clinic

### Requirement: First go-live starts with local identities only
The system SHALL NOT import Supabase Auth credentials or operate a Supabase authentication bridge because no production accounts exist before the first go-live.

#### Scenario: Homolog authentication is initialized
- **WHEN** homolog is provisioned for validation
- **THEN** deterministic seed identities and memberships are created in PostgreSQL and authentication succeeds without any Supabase dependency

### Requirement: Managed access supports invitation and password reset
The system SHALL allow an administrator to invite additional users and SHALL issue one-time expiring tokens for invitation password definition and password reset; magic-link sign-in is deferred to a future capability.

#### Scenario: Invited user defines access
- **WHEN** an invited user submits a valid unexpired one-time token and a compliant password
- **THEN** the password is stored only as an Argon2id hash, the token is consumed, and the user can sign in through a new opaque session
