## ADDED Requirements

### Requirement: Clinic isolation is enforced at authorization and data-integrity boundaries
Every clinic-owned reference SHALL be authorized in application code and constrained to the same clinic in PostgreSQL.

#### Scenario: Appointment references another clinic
- **WHEN** a request supplies a patient, service or professional from another clinic
- **THEN** the request is rejected and no cross-clinic row can be persisted

### Requirement: Authentication endpoints resist abuse
Login, password reset, invitations, bootstrap and sensitive integration endpoints SHALL use account/IP-aware rate limits, safe error messages and an explicit trusted-proxy policy.

#### Scenario: Repeated login failures occur
- **WHEN** a configured threshold is exceeded
- **THEN** further attempts are throttled without revealing whether an account exists and the security event is audited

### Requirement: Browser sessions and request integrity are protected
Authenticated sessions SHALL use revocable opaque tokens stored hashed server-side and cookies with `HttpOnly`, `Secure` and appropriate `SameSite`; mutations SHALL require server-validated CSRF and origin checks.

#### Scenario: JavaScript inspects browser storage
- **WHEN** a user is authenticated
- **THEN** no session secret, provider refresh token or OAuth access token is available in web storage or readable cookies

### Requirement: Google OAuth tokens remain server-side
Google OAuth SHALL use Authorization Code, PKCE/state, exact redirects, minimal scopes, encrypted server-side token storage and revocation.

#### Scenario: OAuth callback is replayed or state is invalid
- **WHEN** the state is absent, expired, mismatched or already consumed
- **THEN** the callback is rejected without exchanging or persisting tokens

#### Scenario: Connection is displayed
- **WHEN** Settings requests Google status
- **THEN** it receives only connection metadata and capability state, never provider tokens

### Requirement: Security claims reflect verified controls
The product SHALL NOT display 2FA, automatic logout, end-to-end encryption, calendar sync or regulatory compliance as active unless the corresponding control is implemented and verified.

#### Scenario: Provider or control is unavailable
- **WHEN** its configuration, health or implementation is incomplete
- **THEN** the UI shows an honest unavailable or planned state with a recovery path

