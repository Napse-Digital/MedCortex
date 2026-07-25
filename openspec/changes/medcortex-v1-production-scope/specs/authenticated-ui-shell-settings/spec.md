## ADDED Requirements

### Requirement: Authenticated modules share one responsive shell
All authenticated pages SHALL use a canonical content container, spacing scale, typography scale and responsive navigation.

#### Scenario: Sidebar is collapsed
- **WHEN** the user collapses the sidebar
- **THEN** the content reflows without overlap, icons remain labeled accessibly and the preference is retained

#### Scenario: App is opened on a small viewport
- **WHEN** the desktop sidebar is hidden
- **THEN** an operable mobile navigation exposes every permitted module

### Requirement: Settings follows clinic-first vertical hierarchy
Settings SHALL present clinic name, address and phone before subscription, integrations, team, appearance and security.

#### Scenario: Settings loads
- **WHEN** clinic/integration data is pending, absent or failed
- **THEN** each section renders an explicit loading, empty or error state rather than sample data

### Requirement: Exactly three themes are supported
The UI SHALL support only light, dark and forest themes across storage, initial HTML, context and component tokens.

#### Scenario: Legacy emerald preference exists
- **WHEN** a stored legacy value is loaded
- **THEN** it is migrated deterministically to forest without a flash of an unsupported theme

### Requirement: Team fields use canonical taxonomy
Area and specialty values SHALL use canonical IDs in frontend, API and database, while legacy values are normalized during migration.

#### Scenario: Medicine is selected
- **WHEN** a team member has canonical or compatible legacy Medicine data
- **THEN** the allowed specialties are displayed and the “select an area first” state is not shown

