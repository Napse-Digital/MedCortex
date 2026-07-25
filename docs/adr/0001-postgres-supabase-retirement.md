# ADR 0001: PostgreSQL apos retirada do Supabase

Data: 2026-05-26
Status: Aceita

Implementacao: adapters, migrations, seeds, configuracao PostgreSQL e pipeline de imagem API preconstruida foram adicionados; backup/restore e a comprovacao do deploy em homologacao continuam como gates pendentes de go-live.

## Decisao

O ClinicCortex nao possui usuarios nem dados de producao. O Supabase sera removido antes do primeiro go-live e nao havera dual-write nem importacao de registros de teste.

- PostgreSQL sera self-hosted na mesma VPS da aplicacao.
- Homologacao e producao terao instancias, volumes, databases, roles e secrets independentes.
- Homologacao sera criada primeiro por migrations SQL e seeds deterministicas.
- Producao somente sera provisionada apos testes de auth/API, backup/restore e gate de zero dependencia Supabase.
- A camada de dados usara SQL versionado e o driver `pg`, por adapters associados aos bounded contexts.
- Backup PostgreSQL devera ser criptografado e armazenado fora da VPS; restore validado em homologacao e requisito de go-live.

## Consequencias

- Registros atuais do Supabase nao compoem migracao operacional.
- Codigo, bundle frontend, containers, CI/CD e secrets nao podem depender de `SUPABASE_*`, `VITE_SUPABASE_*` ou `@supabase/supabase-js` no go-live.
- Uma falha total da VPS afeta app e banco; backup externo e restauracao testada sao controles obrigatorios.
