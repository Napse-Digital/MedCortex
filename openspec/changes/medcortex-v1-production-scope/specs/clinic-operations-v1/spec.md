## ADDED Requirements

### Requirement: Dashboard actions and metrics are functional
Dashboard SHALL remove Export, provide a functional New Consultation action and render real metric states.

#### Scenario: Metrics are unavailable
- **WHEN** the API cannot provide a metric
- **THEN** Dashboard displays loading, empty or error state and never substitutes fabricated production data

### Requirement: Services support verified lifecycle operations
Authorized managers SHALL create, update and soft-delete services with validated duration, mode and price.

#### Scenario: Service is referenced by an appointment
- **WHEN** the service is deleted
- **THEN** historical appointment meaning is preserved and future selection excludes the deleted service

### Requirement: Operational finance is separate from subscription billing
Finance SHALL maintain clinic revenue/expense ledger entries and SHALL NOT reuse SaaS subscription invoices as clinic operational transactions.

#### Scenario: Paid entry is corrected
- **WHEN** an authorized user corrects a settled entry
- **THEN** the system creates an auditable adjustment or reversal instead of erasing financial history

