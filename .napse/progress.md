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
- Git novo em `main`, com commit raiz auditado `3def7b3` e tag anotada
  `baseline-v1-audit` apontando para o mesmo commit.
- Remote privado oficial: `https://github.com/Napse-Digital/MedCortex.git`.
  `main`, `homolog` e a tag `baseline-v1-audit` foram verificadas no destino.
- `CODEOWNERS` e template de PR estão no commit `5364022`.
- Regras clássicas de `main` e `homolog` foram configuradas com PR obrigatório,
  aprovação, check `validate`, branch atualizada, conversas resolvidas, histórico
  linear, sem bypass administrativo, force-push ou deleção.
- O GitHub marca ambas como `Not enforced`: a organização `Napse-Digital` está
  em um plano que exige upgrade para Team/Enterprise para aplicar proteção em
  repositório privado. Em 2026-07-25, o owner aceitou explicitamente prosseguir
  sem upgrade; isso é uma exceção de risco documentada, não proteção ativa.
- As primeiras execuções remotas de CI/deploy falharam; a correção pertence aos
  gates 0.5–0.7 e não deve ser mascarada.
- Tarefas 0.1–0.4 concluídas.
- Doze worktrees W0–W11 foram criados em
  `C:\Users\User\Desktop\napse\MedCortex-worktrees`; todos foram verificados
  com branch exclusiva e árvore limpa. Somente W0 está autorizado a iniciar.
- Tarefa 0.5 concluída no W0: imagens runtime web/API construídas, import de
  `cortexos-contracts` confirmado dentro da API, `nginx -t` aprovado e composes
  local/homolog/produção validados sem registrar segredos.
- Tarefa 0.6 concluída no W0: Node `22.23.1` fixado por arquivo e digest da
  imagem, pnpm atualizado e fixado em `10.34.0`, instalação frozen limpa
  aprovada e scripts nativos restritos por allowlist. `argon2`, contratos,
  imagem API e imagem web passaram nos respectivos smoke tests.
- Tarefa 0.7 concluída no W0: o workflow `validate` cobre typecheck
  web/API/contratos, testes API/contratos, build API, quatro migrations, seed,
  build web e imagens runtime API/web. A matriz local equivalente passou com
  PostgreSQL 16 efêmero; 8 testes API e 7 testes de contratos ficaram verdes.
- W0 publicado no draft PR `Napse-Digital/MedCortex#1` para `homolog`. Após
  duas correções reproduzidas no runner, o workflow remoto `validate` do commit
  `7a8b1e9` passou integralmente no run `30182453544`.
- Checks conhecidos: typecheck web/API/contratos, 8 testes API, 7 testes de
  contratos, migrations, seed, builds web/API e imagens passaram; E2E e
  cobertura de segurança continuam insuficientes.
- OAuth Google server-side pertence à v1; tokens não entram em JWT/browser e a
  sincronização de eventos Google Calendar permanece fora da v1.
- Evolution QR, Meta por flag, agente operacional, Chat e Financeiro entram
  somente após os gates P0/P1 definidos no PRD.

## Próxima execução

```yaml
next_execution:
  owner: "Codex, com apoio local do llama-3.3-70b-instruct"
  change: "medcortex-v1-production-scope"
  task: "1.1"
  worktree: "C:\\Users\\User\\Desktop\\napse\\MedCortex-worktrees\\w1-security"
  branch: "feature/security-platform-hardening"
  mission: "Revisar e integrar o PR #1 em homolog; só então sincronizar W1 e iniciar o hardening de autenticação e sessão."
  accepted_risk: "proteções main/homolog configuradas, porém Not enforced no plano gratuito"
  gates:
    - "W0 é commitado, publicado e revisado por PR"
    - "workflow validate passa no GitHub para a branch W0"
    - "W0 é integrado antes de qualquer alteração funcional no W1"
    - "W1 inicia sincronizado com o baseline integrado"
  do_not:
    - "não restaurar ou importar medcortex-inicial.bundle"
    - "não versionar .env*, tokens, certificados, dumps ou backups"
    - "não iniciar W1 antes do gate remoto de W0"
    - "não habilitar integrações ou agente antes de segurança e dados"
  local_assistant:
    model: "llama-3.3-70b-instruct"
    endpoint: "http://127.0.0.1:1234"
    use: "leitura, classificação, resumo e registros simples/médios"
    supervision: "toda saída deve ser verificada e corrigida pelo agente principal"
    status: "endpoint acessível; quatro inferências em 2026-07-25 expiraram sem primeiro token"
```
