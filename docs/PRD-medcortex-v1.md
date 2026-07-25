# PRD — MedCortex v1.0 para produção

**Status:** draft de implementação  
**Versão:** 1.0  
**Data-base:** 25 de julho de 2026  
**Fonte de diagnóstico:** `docs/auditoria-medcortex-v1-2026-07-25.md`  
**Backlog normativo:** `openspec/changes/medcortex-v1-production-scope/`

## 1. Visão do produto

MedCortex v1.0 é uma plataforma operacional multi-clínica para organizar serviços, equipe, pacientes, agenda, comunicação e financeiro, com um agente capaz de executar ações de agendamento por WhatsApp e Chat sob regras de negócio, autorização e auditoria.

A v1 não é um sistema de decisão clínica. O agente não diagnostica, prescreve ou substitui profissionais; ele opera fluxos administrativos.

## 2. Problema

Clínicas perdem tempo e receita com agenda fragmentada, confirmação manual, remarcação, dúvidas repetitivas e baixa visibilidade operacional. A base atual do MedCortex resolve partes desse fluxo, mas mistura módulos funcionais, placeholders e integrações incompletas, o que impede uma operação segura em produção.

## 3. Objetivos v1

1. Permitir que uma clínica conclua onboarding sem bloqueio e configure serviços, equipe e WhatsApp.
2. Permitir criação e gestão confiável de consultas pelo Dashboard, Agenda, WhatsApp e Chat.
3. Dar ao agente ferramentas limitadas, auditáveis e idempotentes.
4. Entregar Configurações coerentes, três temas e integrações com status real.
5. Incluir Financeiro operacional separado da cobrança da assinatura.
6. Implantar a fundação OAuth Google segura sem prometer sync de calendário.
7. Alcançar um go-live com tenant isolation, rate limiting, cookies, logs, backup/restore e CI/CD verificáveis.
8. Organizar toda implementação em repositório Git novo, branches e worktrees por vertical.

## 4. Não objetivos

- Diagnóstico, triagem clínica, prescrição ou recomendação terapêutica por IA.
- Sincronização de eventos do Google Calendar na v1; somente OAuth e lifecycle da conexão.
- Contabilidade fiscal, emissão de nota, conciliação bancária ou ERP financeiro.
- Exportação de Dashboard ou Financeiro no escopo inicial.
- 2FA até existir uma especificação, implementação e recovery flow próprios.
- Afirmações de certificação/conformidade total sem revisão jurídica e evidência.
- Usar Vercel como produção.

## 5. Personas e permissões

| Persona | Necessidade principal | Limite |
| --- | --- | --- |
| Proprietário/admin | configurar clínica, plano, equipe, integrações e operação | sujeito ao plano e auditoria |
| Médico/profissional | gerir sua agenda, pacientes e usar Chat operacional | sem acesso administrativo salvo permissão |
| Secretária/atendimento | agendar, confirmar, remarcar e cancelar | sem alterar plano/segredos |
| Paciente via WhatsApp | consultar disponibilidade e gerir sua consulta | identidade e confirmação mínimas; sem painel |
| Agente MedCortex | executar ferramentas administrativas autorizadas | sem SQL, credenciais, ação clínica ou bypass de RBAC |
| Operações/SRE | diagnosticar saúde, filas e providers | acesso separado e auditado |

O backend é a autoridade final de permissão, tenant e entitlement. Esconder um botão não substitui autorização.

## 6. Princípios de produto e segurança

- **Estado real:** UI nunca mostra integração ou controle ativo por exemplo/hard-code.
- **Clínica por design:** toda leitura, referência e mutação carrega e valida `clinic_id`.
- **Uma ação, um caso de uso:** Dashboard, Agenda, Chat e WhatsApp compartilham os mesmos comandos.
- **Idempotência:** retries não duplicam consultas, mensagens ou lançamentos.
- **Human-in-the-loop:** incerteza, conflito ou conteúdo clínico exige handoff.
- **Segredo no servidor:** tokens de terceiros não entram no browser, JWT ou logs.
- **Degradação segura:** Agenda manual continua operável se IA ou WhatsApp estiverem desligados.
- **Privacidade mínima:** coletar e reter apenas dados necessários ao fluxo operacional.
- **Acessibilidade/responsividade:** todos os módulos precisam funcionar por teclado e em mobile.

## 7. Escopo funcional por módulo

### 7.1 Dashboard

**Requisitos**

- remover o botão Exportar;
- fazer “Nova consulta” abrir o formulário compartilhado da Agenda;
- atualizar agenda e métricas após sucesso;
- exibir dados reais com loading, vazio e erro;
- manter atalhos coerentes com as permissões do usuário.

**Critérios de aceite**

- uma consulta criada no Dashboard aparece na Agenda sem reload completo;
- duplo clique/retry não duplica a consulta;
- nenhum número fictício é mostrado quando a API falha;
- Exportar não existe no DOM.

### 7.2 Onboarding

**Requisitos**

- substituir passos numéricos divergentes por máquina de estados versionada;
- salvar cada transição no backend antes de avançar;
- permitir retomar após fechar/reabrir;
- timeout, cancelamento, retry e recuperação no bootstrap;
- impedir conclusão apenas local;
- após Serviços, seguir para a conexão WhatsApp quando a capacidade estiver habilitada;
- QR Code Evolution como rollout inicial; Meta em flag própria.

**Critérios de aceite**

- o loader nunca fica indefinidamente sem ação;
- uma falha de conclusão não redireciona ao Dashboard;
- recarregar após Serviços recupera a etapa correta;
- reconectar WhatsApp não exige reiniciar todo onboarding;
- E2E cobre queda da API, timeout e retry.

### 7.3 Serviços

**Requisitos**

- criar, editar e excluir por soft delete;
- validar nome, modo, duração e preço;
- preservar `service_name` histórico em consultas;
- impedir uso futuro de serviço excluído;
- restringir gestão a usuário autorizado.

**Critérios de aceite**

- CRUD API/UI passa em integração e E2E;
- duração não positiva, preço negativo ou modo inválido são rejeitados;
- exclusão não apaga significado de consultas históricas.

### 7.4 Agenda

**Requisitos**

- criar, editar, confirmar, remarcar, cancelar e excluir conforme política;
- tornar profissional obrigatório quando aplicável;
- validar pertencimento de paciente, serviço e profissional à clínica;
- validar operação, duração, timezone e sobreposição;
- compartilhar caso de uso com Dashboard e agente;
- registrar ator/canal e eventos de mudança.

**Critérios de aceite**

- referência de outra clínica é rejeitada pela API e pelo banco;
- duas requisições concorrentes não produzem conflito silencioso;
- drag/drop e resize respeitam as mesmas validações do formulário;
- confirmação, remarcação e cancelamento geram estado/auditoria consistentes.

### 7.5 WhatsApp e Agendamento por agente

**Requisitos**

- provider abstraction mantém Evolution e Meta independentes;
- Evolution usa QR Code e verificação de webhook;
- Meta Cloud API permanece por feature flag;
- o agente consulta disponibilidade e agenda/confirma/remarca/cancela;
- cada tool chama um caso de uso autorizado, nunca repository/SQL;
- idempotency key por intenção/ação;
- handoff em ambiguidade, erro ou conteúdo clínico;
- corrigir separação entre autenticação do usuário e drain token interno.

**Critérios de aceite**

- desligar IA não impede envio/agenda manual;
- provider retry não duplica ação;
- webhook inválido é rejeitado;
- uma tool não consegue atuar em outra clínica;
- auditoria identifica canal, ator, argumentos normalizados e resultado;
- não há aconselhamento clínico.

**Decisão sobre SLM**

O modelo inicial fica atrás de `AiModelPort`. A seleção do SLM depende de avaliação de qualidade, latência, custo, residência de dados e contrato de tratamento. Conteúdo sensível não pode ser enviado a um terceiro antes de DPA/base legal e política de retenção aprovados.

LangGraph é um runtime possível, não uma autorização adicional. Mesmo com grafo, todas as ações passam pelos mesmos use cases.

### 7.6 Chat

**Requisitos**

- criar uma tela de conversa real, separada da configuração de prompt;
- reutilizar núcleo do agente e tools da Agenda;
- responder dúvidas operacionais do usuário médico;
- permitir ações de agenda com confirmação;
- exibir histórico, loading, erro, retry, handoff e feedback;
- aplicar retenção, redaction, RBAC e tenant isolation.

**Critérios de aceite**

- agendar pelo Chat produz o mesmo resultado do formulário;
- conteúdo ou tool result de outra clínica nunca aparece;
- respostas clínicas são recusadas/encaminhadas;
- histórico e ações são auditáveis.

### 7.7 Financeiro

**Requisitos v1**

- item no menu logo abaixo de Serviços;
- ledger de receitas e despesas da clínica;
- campos: descrição, tipo, categoria, competência, vencimento, valor, status e pagamento;
- vínculo opcional com consulta/serviço;
- resumo e filtros por período/status/categoria;
- permissões por função/plano;
- cancelamento/estorno auditável.

**Separação obrigatória**

`Financeiro` não usa `billing_invoices` como transação da clínica. Billing trata a assinatura do MedCortex; Financeiro trata a operação do cliente.

**Fora da v1**

- contabilidade fiscal;
- nota fiscal;
- integração bancária;
- conciliação;
- exportação.

**Critérios de aceite**

- precisão monetária usa decimal, nunca float;
- lançamento pago não é apagado sem ajuste/estorno;
- relatórios não misturam clínicas;
- entitlement e RBAC são testados.

### 7.8 Configurações

**Hierarquia**

1. clínica: nome, endereço e telefone;
2. assinatura;
3. integrações;
4. equipe;
5. aparência;
6. segurança.

**Requisitos**

- remover copy de “tela de exemplo”;
- “Gerenciar assinatura” abre rota/capacidade real ou mostra indisponibilidade honesta;
- três temas: claro, escuro e verde floresta;
- remover/migrar tema esmeralda;
- status real de WhatsApp e Google;
- equipe respeita limite do plano;
- normalizar áreas/especialidades e corrigir Medicina sem especialidades;
- não mostrar 2FA ou auto-logout como ativos sem implementação.

**Critérios de aceite**

- refresh preserva dados e tema;
- valor legado de tema migra para floresta;
- selecionar Medicina libera especialidades canônicas;
- exceder plano falha também no backend;
- integração não configurada nunca aparece “Sincronizada”.

### 7.9 Shell e navegação

**Requisitos**

- sidebar recolhível e preferência persistida;
- navegação móvel operável;
- usar a logo MedCortex já existente;
- remover “Clinical Precision Framework”;
- incluir Financeiro abaixo de Serviços;
- um único `AppContainer`, escala de spacing, tipografia e botões;
- estados de foco, hover, disabled e loading padronizados;
- cards compartilham comportamento visual sem comprometer acessibilidade.

**Critérios de aceite**

- nenhum módulo sobrepõe sidebar/conteúdo;
- todas as rotas permitidas são acessíveis em mobile;
- contraste e foco passam WCAG 2.2 AA nos fluxos críticos;
- telas não usam containers arbitrários sem justificativa.

### 7.10 Google OAuth e Google Calendar

**Escopo v1**

- conectar e desconectar a conta Google;
- Authorization Code com PKCE quando aplicável;
- `state` aleatório, de uso único e expirável;
- redirect URI exata e escopos mínimos;
- callback exclusivamente no backend;
- tokens cifrados no PostgreSQL, rotação, expiração e revogação;
- UI recebe apenas metadata/status;
- auditoria de connect, refresh, erro e disconnect.

**Regras de armazenamento**

- access/refresh tokens não entram em JWT;
- não entram em `localStorage`, `sessionStorage` ou cookie legível;
- não aparecem em URL final, telemetry, health ou logs;
- sessão MedCortex permanece opaca e revogável;
- se JWT surgir futuramente, é curto, rotacionado e contém somente claims mínimas de identidade.

**Google Calendar**

`google_calendar_sync` permanece `false`. A v1 remove o status falso e não chama os métodos 501. Criação/atualização de eventos, conflitos, recorrência e sync bidirecional exigem uma mudança OpenSpec futura.

**Critérios de aceite**

- callback com `state` inválido/reutilizado falha;
- token revogado muda o status e não vaza detalhes;
- disconnect revoga quando possível e elimina o segredo local;
- testes comprovam ausência de token no browser/log.

### 7.11 Landing e cookies

**Requisitos**

- manter a largura interna canônica já validada;
- adicionar card/banner de cookies;
- categorias necessárias e opcionais;
- bloquear analytics/opcionais antes do consentimento;
- persistir e permitir reabrir preferências;
- revisar claims e remover os não comprovados;
- auto-hospedar fontes e reduzir bundle/hero.

**Critérios de aceite**

- rejeitar cookies opcionais não impede login/navegação necessária;
- nenhum script opcional inicializa antes do aceite;
- consentimento pode ser alterado;
- LCP e bundle respeitam orçamento aprovado em homologação.

## 8. Feature flags

A flag única de módulos congelados será removida. Capacidades mínimas:

| Capacidade | Default inicial | Condição |
| --- | --- | --- |
| `whatsapp_evolution` | off | config + webhook + clínica autorizada |
| `whatsapp_meta` | off | Meta configurada + flag |
| `ai_agent` | off | modelo + filas + tools + auditoria |
| `chat` | off | agente ou fallback operacional disponível |
| `finance` | off | migration + entitlement + testes |
| `google_oauth` | off | credentials + encryption + callback |
| `google_calendar_sync` | off | fora da v1 |
| `subscription_billing` | off | provider/config real |

Flags são avaliadas no backend e expostas como capacidades efetivas. O frontend não determina acesso.

## 9. Requisitos não funcionais e gates

### Segurança

- Argon2id preservado;
- sessões opacas hash e revogáveis;
- `HttpOnly`, `Secure`, `SameSite` e CSRF/origin;
- rate limit por IP/conta e trusted proxy;
- CSP, HSTS, frame, referrer, permissions e nosniff;
- secrets em vault/environment, nunca no Git;
- webhook HMAC/token por provider;
- logs com redaction;
- public health mínimo;
- audit log imutável;
- dependency/secret scan e SBOM;
- ameaça/modelagem para OAuth, agente e multi-tenant.

### Dados e LGPD

- minimização, finalidade e retenção documentadas;
- base legal/contratos revisados;
- dados de saúde tratados como sensíveis;
- backup cifrado e restore demonstrado;
- deleção/anonimização definida sem quebrar obrigações de auditoria;
- tracing externo desabilitado até política aprovada.

### Qualidade

- typecheck web/API/contracts;
- unit, integração, contrato e E2E;
- testes de tenant isolation, CSRF, auth, onboarding, agenda, tools, webhooks e OAuth;
- accessibility e visual regression;
- migrations em banco limpo e upgrade;
- testes de retry/idempotência;
- nenhuma feature crítica depende de mock em produção.

### Operação

- Vercel somente homologação;
- produção recebe artefato imutável aprovado;
- host SSH fixado por fingerprint;
- aprovação manual de environment;
- observabilidade de fila/provider sem conteúdo sensível;
- rollback e feature kill-switch ensaiados.

## 10. Repositório, branches, worktrees e especialidades

O repositório novo é o primeiro item do escopo, não uma tarefa administrativa posterior.

| Ordem | Workstream / especialidade | Branch sugerida | Dependência | Entrega |
| --- | --- | --- | --- | --- |
| W0 | DevEx/Platform | `feature/platform-reproducible-baseline` | nenhuma | repo privado, baseline, CI, branches |
| W1 | AppSec/Identity | `feature/security-platform-hardening` | W0 | auth abuse, cookies, headers, logs |
| W2 | Data/Backend | `feature/data-tenant-integrity` | W0 | constraints, taxonomy, audit log |
| W3 | Frontend Design System | `feature/ui-app-shell-settings` | W1/W2 | shell, temas, Configurações/equipe |
| W4 | Clinic Operations | `feature/operations-dashboard-services` | W2/W3 | Dashboard e Serviços |
| W5 | Messaging/Onboarding | `feature/messaging-onboarding-whatsapp` | W1/W2 | state machine, QR, providers |
| W6 | Agenda/AI Tools | `feature/agenda-scheduling-agent` | W2/W4/W5 | agenda, tools, idempotência |
| W7 | AI/Product | `feature/ai-operational-chat` | W6 | Chat com tools compartilhadas |
| W8 | Finance | `feature/finance-clinic-ledger` | W1/W2/W3 | ledger e UI |
| W9 | Identity/Integrations | `feature/integrations-google-oauth` | W1/W2/W3 | OAuth lifecycle; sync off |
| W10 | Growth/Privacy | `feature/privacy-landing-cookie-consent` | W1 | consentimento e claims |
| W11 | QA/SRE/Legal | `feature/release-v1-gates` | W3–W10 | E2E, restore, legal e go-live |

Cada worktree deve conter:

- objetivo e itens OpenSpec;
- owner técnico/especialidade;
- migrations e compatibilidade;
- testes;
- observabilidade;
- flag/rollback;
- checklist de segurança e privacidade;
- PR pequeno o suficiente para revisão.

Mudanças de schema são serializadas: worktrees dependentes rebaseiam após merge da migration anterior.

A convenção operacional completa, o registro dos worktrees e a exceção aceita
para proteção de branches estão em
[`git-worktree-governance.md`](./git-worktree-governance.md).

## 11. Sequência de releases

### Marco 0 — baseline confiável

Repo novo, secrets scan, CI e containers reproduzíveis.

### Marco 1 — fundação segura

Tenant isolation, auth hardening, audit, backup/restore e flags.

### Marco 2 — operação manual coerente

Shell, Configurações, Dashboard, Serviços e Agenda manual.

### Marco 3 — onboarding e mensageria

Onboarding recuperável e Evolution QR; Meta em flag.

### Marco 4 — agente e Chat

Tools idempotentes, WhatsApp/Chat, handoff e auditoria.

### Marco 5 — Financeiro e OAuth

Ledger operacional e conexão Google segura; Calendar sync continua off.

### Marco 6 — release candidate

Cookies, claims, legal, performance, E2E, restore e promoção.

## 12. Métricas de sucesso

Metas iniciais a confirmar em homologação:

- 100% dos usuários de teste concluem ou recuperam onboarding sem suporte técnico;
- zero referência multi-tenant aceita nos testes negativos;
- zero duplicidade em testes de retry das ações do agente;
- 100% das integrações exibem estado derivado da API;
- 100% dos fluxos críticos cobertos por E2E;
- zero segredo/token em bundle, storage do browser, logs e Git;
- restore de homologação dentro do RTO aprovado;
- zero claim público sem capability/evidência associada.

## 13. Definition of Done da v1

A v1 só está pronta quando:

1. todos os P0 da auditoria estão resolvidos;
2. OpenSpec e PRD estão rastreados por PRs/worktrees;
3. Dashboard, Onboarding, Serviços, Agenda, Chat, Financeiro e Configurações atendem seus critérios;
4. Evolution funciona por QR e Meta permanece controlada por flag;
5. Google OAuth conecta/desconecta sem expor tokens e Calendar sync está honestamente desligado;
6. tenant isolation, auth, cookies, rate limit, headers, logs e auditoria passam nos gates;
7. Vercel é somente homologação;
8. backup/restore e rollback foram ensaiados;
9. jurídico revisou termos, privacidade, cookies e uso do provider não oficial;
10. não há UI de exemplo, status falso ou claim não comprovado.

## 14. Decisões abertas

Precisam ser fechadas antes do workstream correspondente:

- SLM/modelo e política de envio/retenção de dados;
- categorias/relatórios finais do Financeiro v1;
- RPO/RTO;
- provedor SMTP;
- domínios definitivos e ambiente de produção;
- política de retenção de mensagens, checkpoints e audit logs;
- aprovador jurídico/LGPD;
- critérios comerciais para planos e limites de equipe.
