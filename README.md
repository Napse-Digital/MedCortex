# MedCortex

Primeira vertical SaaS pública da Napse — gestão para consultórios e pequenas clínicas médicas.

> **Origem:** fork limpo do ClinicCortex (2026-06-11, MED-001/NAPSE-39). O ClinicCortex original
> (`napse/cliniccortex`) é **ativo preservado** e não deve ser alterado a partir daqui.
> Plano completo: `napse/medcortex-reaproveitamento-cliniccortex.md` · Backlog: Linear, projeto
> "MedCortex — MVP vertical clínica".

## Estrutura

```
apps/
├── medcortex-web/        # SPA Vite + React 19 (ex-src/ do ClinicCortex)
└── medcortex-api/        # API NestJS 11 (ex-cortexos-api — renomeado: o nome antigo
                          # colidia com o CortexOS real)
packages/
└── cortexos-contracts/   # contratos compartilhados vertical → NAF (início do CortexOS)
infra/ · deploy/ · docker/  # herdados do ClinicCortex — REVISAR antes de qualquer deploy
                            # (domínios/credenciais ainda apontam para o ClinicCortex)
docs/                     # documentação herdada + nova
.napse/                   # harness de agentes (progress, locks, contexto)
```

## Comandos

```bash
pnpm install
pnpm dev            # web (vite) em :3000
pnpm api:dev        # API em :3002 (requer Postgres+Redis: pnpm stack:local)
pnpm check          # typecheck web
pnpm check:api      # typecheck api
pnpm test:contracts # testes do cortexos-contracts
```

## Regras do repo

- **Tenant = clínica** no MVP (`tenantId == clinicId`). Não renomear tabelas agora.
- **Módulos congelados** (billing Asaas, WhatsApp, IA agent, Google Calendar, webhooks externos):
  código preservado, fora do bootstrap — ver `docs/modulos-congelados.md`. Não apagar.
- **CortexOS:** usado só pelo MedCortex → fica aqui; certeza de reuso entre verticais → `packages/`;
  dúvida → fica aqui com `// candidato-cortexos`.
- **NAF:** integração apenas por eventos (outbox → HTTP ingest). Nunca acoplar bancos.
