# LangGraph e PostgreSQL: prontidao e plano de producao

Atualizado em: 2026-05-26

> **Relação com a v1 (2026-07-25):** permanece como contexto do workstream
> anterior. O agente operacional entrou no escopo do PRD v1, mas runtime,
> modelo e orquestração continuam atrás de ports e não concedem acesso direto
> ao domínio. A ordem atual e os gates de release estão em
> [`PRD-medcortex-v1.md`](./PRD-medcortex-v1.md).

## Decisao

A CortexOS-API e estruturalmente compativel com LangGraph: usa Node/TypeScript, NestJS modular, Redis/BullMQ, worker separado e ports por dominio. A retirada do Supabase foi implementada no source/configuracao: auth local, adapters PostgreSQL e clientes API-first substituem SDK, repositories e variaveis Supabase. Ela ainda nao esta pronta para executar LangGraph ou realizar o primeiro go-live, pois faltam evidencias operacionais de homologacao, backup/restore e testes contratuais/E2E.

A direcao arquitetural e:

- executar LangGraph somente no bounded context `AI Conversation`, consumido por `worker-ai`;
- manter o modelo atras de `AiModelPort` e mensagens atras de `OutboundMessagingPort`;
- usar PostgreSQL proprio como fonte da verdade de dominio e, futuramente, como infraestrutura do checkpointer LangGraph;
- validar em homologacao a retirada ja aplicada em auth, dados, frontend, secrets e deploy;
- conduzir a mudanca por especificacoes e gates testaveis em `openspec/changes/langgraph-postgres-production-runtime/`.

## Estado comprovado

| Area | Estado atual | Implicacao |
| --- | --- | --- |
| Dependencias LangGraph | `@langchain/langgraph` e `@langchain/core` instalados, sem runtime ativado | Biblioteca reservada ao workstream posterior |
| Arquitetura de fila | `CortexEvent`, BullMQ, Redis e `worker-ai` existem | Fronteira adequada para disparo assincrono |
| Worker AI | processor `ai-processing` apenas valida evento | Grafo ainda nao roda em worker |
| Agente WhatsApp | fluxo legado permanece no codigo, mas `WHATSAPP_ENABLE_AGENT=true` e recusado na configuracao | Nao e habilitado antes do workstream LangGraph |
| Persistencia | migrations/seeds SQL, pool `pg` e adapters separados para Identity, Clinic Operations, Billing e Messaging | Falta executar ensaio limpo e restore em homologacao |
| Auth/frontend | cookie opaco, Argon2id, CSRF/origin, SMTP e clientes CortexOS-API implementados; SDK removido | Falta validar fluxos E2E e entrega SMTP real |
| Deploy | compose/env/workflows usam PostgreSQL; a CI gera/smoke-testa e transfere a imagem API, que compose reutiliza em API/migrate/workers | Executar o pipeline em homologacao e comprovar secrets/health/rollback |
| Durabilidade LangGraph | sem checkpointer PostgreSQL ou `thread_id` de negocio | Sem retomada/replay confiavel |
| Tools sensiveis | calendar write incompleto | Nao habilitar agenda/autonomia ainda |

## Por que Spec-Driven com DDD

O grafo sera um componente do bounded context `AI Conversation`, e nao um script que conhece diretamente banco, provider e frontend. Em TypeScript, os contratos equivalentes aos modelos Pydantic de exemplos Python serao schemas Zod/`StateSchema` e ports tipadas.

Isto permite:

- testar um node como `validateEligibility` com estado artificial, sem executar LLM ou nodes anteriores;
- desenvolver prompts, adapters de modelo e tools em paralelo contra contratos aprovados;
- substituir Gemini por outro adapter de `AiModelPort` sem alterar decisoes ou topologia do grafo;
- manter PostgreSQL, Meta, Evolution e identity provider como adapters fora das regras de dominio;
- converter cada cenario OpenSpec em teste e gate de rollout.

Bounded contexts envolvidos:

| Contexto | Responsabilidade na mudanca |
| --- | --- |
| Identity & Access | operar auth local, convites/reset SMTP e isolamento/roles por clinica |
| Clinic Operations | operar endpoints API-first para os dados do frontend |
| Messaging | receber eventos e enviar respostas por Meta/Evolution |
| AI Conversation | orquestrar LangGraph, decisoes e auditoria |
| Billing | migrar repositories e entitlements para PostgreSQL |
| Platform Operations | PostgreSQL, migrations, filas, observabilidade, deploy e rollback |

## Fluxo para responder perguntas arquiteturais

1. Formular a pergunta como decisao verificavel e risco de producao.
2. Levantar evidencia no codigo, manifestos, migrations, compose, CI e testes atuais.
3. Consultar a documentacao oficial vigente pelo MCP `langchain_docs` ou paginas oficiais e registrar URL e versao assumida.
4. Atualizar a spec da capacidade afetada com requisitos `SHALL` e cenarios `WHEN/THEN`.
5. Montar a matriz `requisito -> evidencia atual -> gap -> teste -> gate de rollout`.
6. Implementar somente por tarefas OpenSpec e fechar tarefa apenas com sua verificacao executada.
7. Reavaliar specs quando mudar dependencia, provider, identidade ou deployment.

Precedencia em caso de conflito: comportamento executavel em producao, specs aprovadas do projeto, documentacao oficial atual do fornecedor e, por ultimo, guias auxiliares.

## Plano executavel

O plano rastreavel esta em `openspec/changes/langgraph-postgres-production-runtime/tasks.md`. Ordem vigente:

1. Concluido em codigo: baseline/ADRs, migrations e seeds, ports/adapters PostgreSQL, auth local com SMTP, clientes frontend API-first, retirada do SDK/configuracao Supabase e bloqueio de ativacao do agente legado.
2. Gate de homologacao: executar migrations/seeds em banco vazio, contract tests por contexto, isolamento de clinica, auth/CSRF/invite/reset e E2E que falhe se houver request Supabase.
3. Gate operacional: backup off-VPS criptografado, restore comprovado, secrets separados e execucao real do pipeline configurado para implantar a imagem da API ja smoke-testada em Alpine, sem compilacao nativa da API na VPS.
4. Primeiro go-live: provisionar somente PostgreSQL de producao isolado, rodar migrations sem seeds funcionais e realizar bootstrap admin unico.
5. Workstream posterior: especificar e implementar `AI Conversation`/LangGraph em `worker-ai`, checkpointer PostgreSQL e tools autorizadas sobre ports; nenhum node acessa SQL ou provider diretamente.

## Documentacao oficial usada

- [LangGraph JavaScript overview](https://docs.langchain.com/oss/javascript/langgraph/overview)
- [LangGraph persistence](https://docs.langchain.com/oss/javascript/langgraph/persistence)
- [LangGraph durable execution](https://docs.langchain.com/oss/javascript/langgraph/durable-execution)
- [LangGraph testing](https://docs.langchain.com/oss/javascript/langgraph/test)
- [LangSmith sensitive trace data](https://docs.langchain.com/langsmith/mask-inputs-outputs)
