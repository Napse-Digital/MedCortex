# MedCortex — Progress Snapshot

Atualizado em 2026-07-25 por Codex, com solicitação de apoio ao
`llama-3.3-70b-instruct` e revisão final obrigatória pelo agente principal.

## Estado atual

- A fonte canônica da v1 é `docs/PRD-medcortex-v1.md`, apoiada por
  `docs/auditoria-medcortex-v1-2026-07-25.md`.
- O change ativo é `medcortex-v1-production-scope`: 72 tarefas, schema
  `spec-driven`, artefatos completos e validação OpenSpec estrita verde.
- Tarefa 0.1 concluída: inventário, hashes, licenças e scan local de segredos
  registrados em `docs/baseline-v1-inventory.md`.
- Três `.env*` locais e `medcortex-inicial.bundle` estão ignorados; valores não
  foram registrados.
- O bundle antigo não possui proveniência aprovada e não deve ser restaurado.
- Um Git novo foi inicializado localmente em `main`; primeiro commit e tag
  `baseline-v1-audit` ainda não foram criados.
- Tarefa atual: 0.2, revisão final do baseline antes do primeiro commit.
- Checks conhecidos: typecheck web/API, 8 testes API e build web passaram; E2E
  e cobertura de segurança continuam insuficientes.
- OAuth Google server-side pertence à v1; tokens não entram em JWT/browser e a
  sincronização de eventos Google Calendar permanece fora da v1.
- Evolution QR, Meta por flag, agente operacional, Chat e Financeiro entram
  somente após os gates P0/P1 definidos no PRD.

## Próxima execução

```yaml
next_execution:
  owner: "Codex, com apoio local do llama-3.3-70b-instruct"
  change: "medcortex-v1-production-scope"
  task: "0.2"
  mission: "Revisar o stage, criar o primeiro commit auditado e aplicar a tag baseline-v1-audit."
  gates:
    - "git check-ignore confirma .env.local, .env.homolog, .env.production e medcortex-inicial.bundle"
    - "stage não contém secret, certificado, dump, build ou node_modules"
    - "OpenSpec estrito, typechecks, testes e build aplicáveis permanecem verdes"
    - "commit e tag apontam para o mesmo baseline revisado"
  do_not:
    - "não restaurar ou importar medcortex-inicial.bundle"
    - "não versionar .env*, tokens, certificados, dumps ou backups"
    - "não criar worktrees antes dos gates 0.2–0.4"
    - "não habilitar integrações ou agente antes de segurança e dados"
  local_assistant:
    model: "llama-3.3-70b-instruct"
    endpoint: "http://127.0.0.1:1234"
    use: "leitura, classificação, resumo e registros simples/médios"
    supervision: "toda saída deve ser verificada e corrigida pelo agente principal"
    status: "endpoint acessível; três inferências em 2026-07-25 expiraram sem primeiro token"
```

