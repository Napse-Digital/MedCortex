## ADDED Requirements

### Requirement: A trusted Git baseline precedes parallel implementation
The project SHALL create a new private Git repository from a secret-scanned, buildable and tested workspace before any feature worktree is created.

#### Scenario: Baseline is ready
- **WHEN** ignored files, secrets, licenses, build inputs and tests have been inventoried
- **THEN** the project may create the initial commit, protected `main` and `homolog` branches, a baseline tag and module worktrees

#### Scenario: Existing bundle is discovered
- **WHEN** a Git bundle or unrelated history is present in the workspace
- **THEN** it is excluded from the baseline unless its provenance and contents are explicitly reviewed and approved

### Requirement: Each module is delivered through an isolated worktree
Every v1 module SHALL use a bounded branch/worktree with declared dependencies, migration ownership, acceptance tests and rollback notes.

#### Scenario: A module needs a schema migration
- **WHEN** its worktree depends on another unmerged schema change
- **THEN** implementation waits for the schema gate or rebases on the merged migration before adding a new sequential migration

### Requirement: Production uses verified immutable artifacts
Production SHALL receive the same versioned artifact that passed CI and homologation, without rebuilding source on the production host.

#### Scenario: Main receives a push
- **WHEN** required checks or environment approval are missing
- **THEN** production deployment remains blocked

