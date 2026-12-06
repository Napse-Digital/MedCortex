# Auditoria de prontidão do MedCortex v1.0

**Data:** 25 de julho de 2026  
**Status:** concluída antes da elaboração do PRD  
**Escopo:** UI, funcionalidades, banco, autenticação, integrações, segurança, testes, build, CI/CD e documentação  
**Critério de severidade:** P0 bloqueia go-live; P1 bloqueia a feature afetada; P2 é melhoria controlada.

## 1. Resumo executivo

O repositório contém uma base relevante: React/Vite, NestJS, PostgreSQL, Redis/BullMQ, autenticação própria, agenda, serviços, pacientes, adapters Meta/Evolution e billing. Na varredura inicial, o código passava nos typechecks web/API e em oito testes. Após as tarefas 1.1–1.5, a suíte da API possui 48 testes verdes; os demais bloqueadores deste documento continuam valendo até sua tarefa correspondente ser concluída.

Isso ainda não constitui uma versão 1.0 pronta para produção. Os principais bloqueadores são:

1. não há repositório Git utilizável — `.git` é um diretório vazio;
2. os Dockerfiles não copiam o workspace completo antes de instalar/buildar;
3. a agenda permite referências de paciente/serviço de outra clínica;
4. o onboarding pode ficar preso ou divergir entre estado local e persistido;
5. autenticação e recuperação não possuem defesa explícita contra abuso;
6. CI/CD confia em host SSH descoberto no momento e pode implantar produção ao fazer push em `main`;
7. UI e landing comunicam controles/integrações não implementados;
8. OAuth Google, Chat e Financeiro operacional não existem.

O código atual deve ser tratado como baseline de desenvolvimento, não como release candidate.

## 2. Evidências executadas

| Verificação | Resultado | Observação |
| --- | --- | --- |
| `git status` | falhou | diretório `.git` vazio; não é um repositório |
| Typecheck web | passou | TypeScript sem erros |
| Typecheck API | passou | TypeScript sem erros |
| Testes API | 8 passaram | somente adapters Evolution, messaging e billing |
| Build web de produção | passou | chunk JS minificado de ~2,0 MB; warning do Vite |
| Asset principal | auditado | imagem hero cérebro/mãos ~1,34 MB |
| API health/diagnóstico local | passou | `/health` mínimo; diagnóstico `401/401/200`; health legado `404` |
| Landing em browser | passou parcialmente | sem overflow e containers internos com a mesma largura máxima de 1280 px |
| Cookie consent | ausente | nenhum componente/estado de consentimento encontrado |
| OpenSpec v1 | passou | `openspec validate ... --strict`: válido |

O gerenciador `pnpm` local apresentou falha de verificação/seleção de versão. Os binários já instalados permitiram os checks, mas a instalação reproduzível ainda não está provada.

## 3. Achados P0 — bloqueiam o go-live

### AUD-001 — não existe baseline Git confiável

- `.git` está vazio e `git status` não reconhece o workspace.
- Não há histórico, branch protegida, rastreabilidade de mudança ou base segura para worktrees.
- Existe `medcortex-inicial.bundle`, mas sua origem/conteúdo não foram aprovados.

**Ação:** inventariar segredos e arquivos, criar repositório privado novo, primeiro commit auditado, `main`, `homolog`, proteção e tag de baseline antes de qualquer worktree.

### AUD-002 — containers não reproduzem o monorepo

- O `docker-compose.yml` monta `./src`, `./index.html`, `./vite.config.ts` e tsconfigs na raiz, mas esses caminhos não existem; o frontend real está em `apps/medcortex-web`.
- Os Dockerfiles copiam `package.json` e `pnpm-lock.yaml` antes do install, mas não copiam `pnpm-workspace.yaml` e `packages/cortexos-contracts`.
- O build da API chama `contracts:build`, embora o pacote de contratos não esteja na imagem nessa etapa.

**Risco:** CI ou deploy podem falhar, ou uma imagem diferente do código validado pode ser produzida.

**Ação:** corrigir contexto/cópias do workspace e provar builds limpos das imagens em CI.

### AUD-003 — integridade multi-tenant incompleta

- `appointments` possui `clinic_id`, `patient_id` e `service_id`, mas as FKs de paciente/serviço não garantem a mesma clínica.
- O adapter cria a consulta usando IDs recebidos sem buscar/validar o pertencimento.
- A migration de profissional introduz FK composta, mas o adapter não persiste `professional_member_id`.
- Schemas de update são records genéricos; valores críticos são filtrados, mas não semanticamente validados.

**Risco:** vínculo acidental ou malicioso entre dados de clínicas diferentes.

**Ação:** FKs compostas, validação de use case e testes negativos de tenant isolation.

### AUD-004 — onboarding não possui uma máquina de estados confiável

- O loader “Retomando seu onboarding” não tem timeout, abort ou retry.
- A conclusão grava primeiro um passo intermediário e depois tenta concluir; em falha, o frontend ainda pode marcar estado local e navegar.
- O lock de conclusão não é resetado em todos os erros.
- Frontend, resolução de entrada e schema usam limites de passo divergentes.
- Etapas estão puladas pela regra de módulos congelados, inclusive a conexão WhatsApp.

**Risco:** usuário preso, loop de redirect ou onboarding exibido como concluído sem persistência.

**Ação:** estado versionado, transição atômica/idempotente, recuperação e E2E após Serviços.

### AUD-005 — autenticação e borda HTTP parcialmente endurecidas

- Remediado na tarefa 1.3: login, reset, confirmação, convite, bootstrap,
  agente e providers possuem rate limiting por conta/IP/provider com buckets
  HMAC; o trusted proxy é explícito e não há leitura manual de
  `X-Forwarded-For`.
- Remediado na tarefa 1.4: API/Nest usa Helmet e CSP restrita; Nginx e Vercel
  aplicam CSP, HSTS, frame, nosniff, referrer e Permissions-Policy, com
  políticas distintas para web e API.
- Remediado na tarefa 1.5: `/health` retorna somente `{"ok":true}`; detalhes de
  PostgreSQL, Redis, filas, workers e providers ficam em
  `/health/diagnostics`, protegido por Bearer token dedicado, comparação em
  tempo constante e contrato `no-store`.
- Remediado na tarefa 1.5: Pino usa redação centralizada; detalhes arbitrários,
  bodies, mensagens, credenciais e PII passam por censura; o filtro HTTP não
  reflete `diagnostic` ou mensagens 5xx e remove query strings dos caminhos.
- Remediado na tarefa 1.5: o log de acesso do Nginx não persiste IP, query,
  referer ou user-agent, e o Error Boundary não exibe stack ao usuário.
- Pendente: a política de senha exige somente oito caracteres.

**Ação remanescente:** política de senha, audit log e testes de segurança
regressivos do gate P1.

### AUD-006 — processo de produção não é seguro/reproduzível

- `deploy-production.yml` dispara em push para `main`; a aprovação depende de configuração externa não comprovada.
- `ssh-keyscan` aceita a chave apresentada no deploy, sem fingerprint previamente confiável.
- GitHub Actions usam tags mutáveis como `@v4`, não SHAs fixos.
- CI não executa E2E de auth/tenant, dependency scan, secret scan, SBOM ou accessibility.
- O workflow exige vários secrets mesmo quando a respectiva feature deveria estar desativada.

**Ação:** artefato imutável promovido, environment approval obrigatório, host key fixada, actions por SHA e gates de segurança.

### AUD-007 — estados e claims criam falsa garantia

- Configurações mostra Google Calendar “Sincronizado”, mas create/update do adapter retornam HTTP 501.
- A tela apresenta 2FA e logout automático como cards de exemplo, sem implementação.
- A landing afirma criptografia ponta a ponta e conformidade total LGPD/CRM/CFM sem evidência técnica/jurídica.
- Métricas e demonstração comunicam módulos não entregues.

**Ação:** estados reais vindos da API; remover/qualificar claims até implementação e revisão.

## 4. Achados P1 — bloqueiam a feature

### Produto e UI

- Sidebar fixa em `w-80`, não recolhível e sem navegação móvel substituta.
- Header ainda exibe ícone/texto separado e “Clinical Precision Framework”.
- Financeiro não está no menu; Chat não existe.
- A rota CortexAI é configuração de prompt, não uma experiência de chat.
- Dashboard mantém “Exportar” sem ação e “Nova consulta” sem handler.
- Configurações começa por um bento de exemplo, oferece quatro temas e não prioriza dados da clínica.
- Containers do app variam entre `max-w-4xl`, `max-w-6xl` e `max-w-7xl`.
- Landing usa Manrope, enquanto áreas autenticadas misturam Syne/Space Grotesk e cores hard-coded.
- Não há consentimento de cookies.

### Equipe e plano

- Seeds usam `area_id` como `clinica_geral`/`dermatologia`, enquanto a UI espera IDs como `medicina`.
- O backend aceita strings arbitrárias; a UI pode exibir Medicina sem conseguir liberar especialidades.
- Entitlements existem no banco, mas precisam ser aplicados e testados em convite/edição.

### Agenda e Serviços

- Serviços possui CRUD aparente e autorização de gestão, mas não há testes de controller/E2E.
- Agenda possui UI rica, porém backend valida apenas datas mínimas, não profissional, overlap, status, tipo ou referências da clínica.
- Dashboard e Agenda não compartilham hoje o fluxo de criação.

### WhatsApp e agente

- A abstração suporta Meta/Evolution, porém uma única flag congela todos os módulos.
- `POST /whatsapp/messages/send` autentica o usuário e repassa o cookie como bearer; o service exige o drain token interno, tornando o fluxo incompatível.
- `WHATSAPP_ENABLE_AGENT=true` é bloqueado explicitamente no config atual.
- O service WhatsApp concentra muitas responsabilidades.

### OAuth e Google Calendar

- Não há authorization endpoint, callback, tabela de tokens, revogação ou rotação para Google.
- Os dois métodos de evento do adapter são stubs 501.
- O webhook valida token, mas isso não equivale a OAuth nem sincronização.

### Financeiro

- As tabelas atuais representam billing da assinatura MedCortex.
- Não existe ledger operacional da clínica, fluxo de caixa, categorias ou lançamentos.

## 5. Achados P2 — qualidade e eficiência

- Bundle JS principal ~2 MB minificado; faltam code splitting e orçamento de performance.
- Hero da landing é pesado.
- Fontes são carregadas de terceiros; convém auto-hospedar para privacidade, CSP e performance.
- A landing usa botões para alguns destinos que poderiam ser links semânticos.
- Não há baseline de accessibility, visual regression ou mobile E2E.
- Existem nomes legados ClinicCortex/CortexOS em docs, workflows, domínios e imagens.

## 6. Controles positivos já presentes

- Senhas com Argon2id.
- Sessões opacas; token armazenado como hash.
- Cookie de sessão `HttpOnly`, `Secure` fora do local e `SameSite=Lax`.
- CSRF double-submit validado contra hash server-side.
- CORS com allowlist.
- Tokens de reset/convite hash, expiração e revogação de sessões após reset.
- Tokens Meta cifrados no servidor.
- Webhook Meta com verificação HMAC e Evolution com token.
- Mutations principais passam por CSRF e acesso à clínica.
- Migrations são transacionais e versionadas.
- PostgreSQL local está configurado e saudável.
- A landing não tem overflow horizontal e seus containers internos já estão uniformes.

Esses controles devem ser preservados e cobertos por testes; não eliminam os gaps acima.

## 7. Conclusão

A ordem segura é:

1. Git novo e baseline reproduzível;
2. segurança, integridade multi-tenant, CI/CD e backup/restore;
3. shell/Configurações;
4. Dashboard/Serviços;
5. Onboarding/WhatsApp;
6. Agenda/agente/Chat;
7. Financeiro;
8. OAuth Google com Calendar sync ainda desligado;
9. cookies, legal e gates finais.

O backlog executável está em `openspec/changes/medcortex-v1-production-scope/tasks.md`.
