# Documentação MedCortex

## Fonte canônica da versão 1.0

1. [`PRD-medcortex-v1.md`](./PRD-medcortex-v1.md) — escopo, critérios de aceite, módulos, segurança, OAuth, workstreams e gates.
2. [`auditoria-medcortex-v1-2026-07-25.md`](./auditoria-medcortex-v1-2026-07-25.md) — diagnóstico do repositório que fundamenta o PRD.
3. [`../openspec/changes/medcortex-v1-production-scope/`](../openspec/changes/medcortex-v1-production-scope/) — proposta, design, requisitos e tarefas executáveis.
4. [`git-worktree-governance.md`](./git-worktree-governance.md) — branches, worktrees, dependências, promoção e exceção de proteção aceita.

Em caso de conflito sobre a v1, prevalece: requisito OpenSpec aprovado, PRD v1, ADR aplicável, evidência executável do código e, por último, documentação histórica.

## Documentos arquiteturais ainda úteis

- [`cortexos-event-driven-architecture.md`](./cortexos-event-driven-architecture.md): arquitetura assíncrona e contratos de eventos.
- [`langgraph-postgres-production-plan.md`](./langgraph-postgres-production-plan.md): contexto do workstream anterior de PostgreSQL/LangGraph.
- [`supabase-retirement-inventory.md`](./supabase-retirement-inventory.md): evidência histórica da retirada do runtime Supabase.
- [`adr/`](./adr/): decisões de persistência e identidade.
- [`../infra/runbooks/`](../infra/runbooks/): operação, backup, restore, filas, secrets e rollback.

## Documentos históricos ou superseded

- [`MVP.md`](./MVP.md): exploração histórica de produto; não define mais o escopo.
- [`modulos-congelados.md`](./modulos-congelados.md): descreve a flag monolítica atual, que será substituída por flags por capacidade.
- [`cliniccortex-documentacao-completa.md`](./cliniccortex-documentacao-completa.md): consolidação histórica com naming e paths legados.
- [`vercel-supabase-temporary-deploy.md`](./vercel-supabase-temporary-deploy.md): referência temporária; Vercel é homologação-only.
- [`Termos de uso.md`](./Termos%20de%20uso.md): rascunho jurídico não aprovado; exige revisão de marca, LGPD, cookies e providers.

Documentos históricos não devem ser usados para reativar módulos, implantar produção ou comunicar claims comerciais sem conferir a fonte canônica.
