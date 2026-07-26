# MedCortex — Progress Snapshot

Atualizado em 2026-07-25 por Codex, com solicitação de apoio ao
`llama-3.3-70b-instruct` e revisão final obrigatória pelo agente principal.

## Estado atual

- A fonte canônica da v1 é `docs/PRD-medcortex-v1.md`, apoiada por
  `docs/auditoria-medcortex-v1-2026-07-25.md`.
- O change ativo é `medcortex-v1-production-scope`: 72 tarefas, schema
  `spec-driven`, artefatos completos, 12 tarefas concluídas e validação OpenSpec
  estrita verde.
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
- As primeiras execuções remotas de CI/deploy falharam e foram corrigidas nos
  gates 0.5–0.7, sem apagar o histórico dessas falhas.
- Tarefas 0.1–0.7 e 1.1–1.5 concluídas.
- Doze worktrees W0–W11 foram criados em
  `C:\Users\User\Desktop\napse\MedCortex-worktrees`; todos usam branch
  exclusiva. W0 e W2 foram integrados; W1 é o workstream funcional atual.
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
- W0 foi integrado em `homolog` pelo PR `Napse-Digital/MedCortex#1`, squash
  `54b7484`, após o workflow remoto `validate` do head `4f03764` passar
  integralmente no run `30182587979`.
- O GitHub recusou a autoaprovação porque autor e revisor são a mesma
  identidade. A revisão técnica foi registrada como comentário no review
  `4780613880`; o owner autorizou explicitamente a integração e o merge foi
  fixado ao SHA validado.
- Checks conhecidos: typecheck web/API/contratos, 8 testes API, 7 testes de
  contratos, migrations, seed, builds web/API e imagens passaram; E2E e
  cobertura de segurança continuam insuficientes.
- W2 foi sincronizado por fast-forward com `origin/homolog`. A tarefa 1.1
  adicionou a migration `0005_appointments_tenant_integrity.sql`, que remove
  vínculos legados entre clínicas antes de habilitar FKs compostas para
  paciente, serviço e profissional.
- O teste `test:tenant-migration` passou em PostgreSQL 16: normalização sem
  apagar agendamentos, três rejeições `23503`, `ON DELETE SET NULL` limitado ao
  identificador do recurso e três constraints validadas. As cinco migrations,
  seed, build, typechecks API/contratos e os 8 testes API também passaram.
- A tarefa 1.2 centralizou os schemas de serviço, paciente, agendamento e
  equipe. Create/update agora rejeitam modos, durações, preços, datas, contatos,
  status, intervalos e áreas inválidos; convites reutilizam a mesma regra de
  equipe e payloads não confiáveis deixam de atravessar o parser.
- Foram adicionados 13 testes de schema. A suíte API passou com 5 arquivos e
  21 testes, além do typecheck da API.
- W2 foi integrado em `homolog` pelo PR `Napse-Digital/MedCortex#2`, squash
  `38251eb`, após o workflow remoto `validate` do head `3509cb3` passar
  integralmente no run `30184267453`. A revisão técnica ficou registrada no
  review `4780719376`; a mesma identidade não pôde autoaprovar e o owner
  autorizou explicitamente o merge fixado ao SHA validado.
- W1 foi sincronizado por fast-forward com `origin/homolog`. A tarefa 1.3 criou
  buckets atômicos de rate limiting no PostgreSQL, com chaves HMAC que não
  armazenam e-mail, IP, token ou credencial em claro.
- Login, recuperação de senha, convites, bootstrap, endpoints de agente e
  webhooks de provider agora aplicam limites específicos por conta/IP/provider,
  retornam `429` com `Retry-After` e falham fechados quando identificadores ou
  contadores obrigatórios não estão disponíveis.
- `TRUST_PROXY_HOPS` configura explicitamente a confiança do Express e substitui
  a leitura manual de `X-Forwarded-For`; homologação/produção exigem
  `RATE_LIMIT_KEY_SECRET` com ao menos 32 caracteres.
- O gate local da tarefa 1.3 passou com TypeScript 5.6.3, 7 arquivos/27 testes
  API e PostgreSQL 16 real: migrations `0001`–`0006`, seed e
  `test:rate-limit`. O PostgreSQL efêmero foi removido depois da validação.
- A tarefa 1.3 foi integrada em `homolog` pelo PR
  `Napse-Digital/MedCortex#3`, squash `b5de57b`, após o workflow remoto
  `validate` do head `4738b96` passar integralmente no run `30185203649`.
  A revisão técnica sem achados bloqueantes foi registrada no review
  `4780794344`; a mesma identidade não pôde autoaprovar e o owner autorizou
  explicitamente o merge fixado ao SHA validado.
- A tarefa 1.4 adicionou Helmet `8.3.0` antes de CORS/rotas e uma CSP de API
  `default-src 'none'`; HSTS é aplicado pela API somente fora de local.
- Nginx runtime/edge e Vercel diferenciam CSP web e API, aplicam
  Permissions-Policy, referrer, nosniff, frame `DENY` e HSTS na terminação TLS.
  A CSP web permite somente os recursos existentes: serviço interno
  homolog/produção, ViaCEP, Google Maps, fontes e Embedded Signup da Meta.
- O inicializador de tema foi movido para um asset same-origin, eliminando a
  necessidade de `'unsafe-inline'` em `script-src`.
- O gate local da tarefa 1.4 passou com TypeScript 5.6.3, typecheck web/API,
  8 arquivos/29 testes API, builds homolog/produção e imagens runtime web/API,
  verificador de consistência, schema oficial da Vercel sem erros, `nginx -t`
  TLS e headers reais no Nginx para respostas `200`, `404` e `502`. Imagens,
  contêineres e certificados efêmeros foram removidos após a validação.
- A tarefa 1.4 foi integrada em `homolog` pelo PR
  `Napse-Digital/MedCortex#4`, squash `46df443`, após o workflow remoto
  `validate` do head `c5d366d` passar integralmente no run `30186183690`.
  A revisão técnica sem achados bloqueantes foi registrada no review
  `4780831663`; a mesma identidade não pôde autoaprovar e o owner autorizou
  explicitamente o merge fixado ao SHA validado.
- A tarefa 1.5 tornou `GET /health` uma liveness constante
  `{"ok":true}` e removeu os endpoints públicos de PostgreSQL, Redis, filas e
  workers. `GET /health/diagnostics` exige Bearer token dedicado, comparação em
  tempo constante e retorna somente estado operacional autenticado.
- Pino possui configuração central de censura e detalhes arbitrários passam
  por redação recursiva. Mensagens internas de 5xx, `diagnostic`, bodies,
  credenciais, PII e query strings não atravessam o filtro HTTP nem os logs.
  O acesso Nginx não persiste IP, query, referer ou user-agent; o Error Boundary
  deixou de exibir stack.
- O gate local da tarefa 1.5 passou com TypeScript 5.6.3, typecheck web/API,
  14 arquivos/48 testes API, builds web de homologação/produção, verificadores
  de headers e observabilidade, Compose local/Hostinger e `nginx -t` na imagem
  oficial. O smoke HTTP real comprovou `health=200`, diagnóstico
  `401/401/200` e endpoint legado `404`; processo e certificados efêmeros foram
  removidos.
- A execução local usou o Node 24 disponível no host e exibiu o aviso de engine;
  a matriz canônica remota permanece Node `22.23.1`/pnpm `10.34.0` e deverá
  validar novamente o PR de W1.
- OAuth Google server-side pertence à v1; tokens não entram em JWT/browser e a
  sincronização de eventos Google Calendar permanece fora da v1.
- Evolution QR, Meta por flag, agente operacional, Chat e Financeiro entram
  somente após os gates P0/P1 definidos no PRD.

## Próxima execução

```yaml
next_execution:
  owner: "Codex, com apoio local do llama-3.3-70b-instruct"
  change: "medcortex-v1-production-scope"
  task: "gate 1.5 -> 1.6"
  worktree: "C:\\Users\\User\\Desktop\\napse\\MedCortex-worktrees\\w1-security"
  branch: "feature/security-observability-hardening"
  mission: "Publicar e validar o gate 1.5; depois criar audit log imutável para autenticação, equipe, integrações, agenda, agente e financeiro na tarefa 1.6."
  accepted_risk: "proteções main/homolog configuradas, porém Not enforced no plano gratuito"
  gates:
    - "W0 integrado em homolog pelo PR #1 no SHA 54b7484"
    - "W2 integrado em homolog pelo PR #2 no SHA 38251eb"
    - "W1/1.3 integrado em homolog pelo PR #3 no SHA b5de57b"
    - "W1/1.4 integrado em homolog pelo PR #4 no SHA 46df443"
    - "redação, diagnóstico autenticado, 48 testes API e typechecks passam localmente"
    - "Compose, Nginx TLS e smokes HTTP passam localmente"
    - "PR de W1/1.5 deve passar no workflow validate com Node 22.23.1"
  do_not:
    - "não restaurar ou importar medcortex-inicial.bundle"
    - "não versionar .env*, tokens, certificados, dumps ou backups"
    - "não marcar 1.6 concluída antes de provar imutabilidade e cobertura de atores/eventos"
    - "não habilitar integrações ou agente antes de segurança e dados"
  local_assistant:
    model: "llama-3.3-70b-instruct"
    endpoint: "http://127.0.0.1:1234"
    use: "codificação, escrita, leitura, classificação e registros simples/médios"
    supervision: "toda saída deve ser verificada e corrigida pelo agente principal"
    status: "endpoint de modelos acessível; onze inferências até 2026-07-26 expiraram sem primeiro token; nenhuma saída foi incorporada ou atribuída ao Llama"
```
