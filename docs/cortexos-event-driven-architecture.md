# CortexOS-API: Producer -> Queue -> Consumer

Este documento registra o protocolo estrutural atual para a evolucao da API do ClinicCortex para a CortexOS-API.

## Papel da CortexOS-API

A CortexOS-API continua dentro do pacote `cortexos-api` nesta fase, mas passa a ser tratada como gateway de eventos:

1. recebe HTTP/webhooks;
2. valida payload minimo;
3. cria um `CortexEvent`;
4. publica no BullMQ;
5. responde `2xx` somente se o evento foi aceito pela fila.

Processamento lento, integracoes externas, retries e persistencia final devem ocorrer em workers.

## Contrato de evento

```ts
type CortexEvent = {
  id: string;
  version: 1;
  source: "meta" | "evolution" | "asaas" | "google-calendar" | "cortexos";
  type: string;
  environment: "local" | "homolog" | "production";
  clinicId?: string | null;
  idempotencyKey: string;
  requestId: string;
  occurredAt: string;
  payload: unknown;
  metadata?: Record<string, unknown>;
};
```

O `jobId` do BullMQ deve usar `idempotencyKey` para manter retry e duplicidade seguros.

## Filas

- `billing-events`
- `calendar-sync-events`
- `whatsapp-events`
- `notifications`
- `ai-processing`
- `dead-letter`

Cada fila tem um processor por dominio. Na v1, alguns processors apenas validam e registram o evento para evitar jobs sem consumidor.

## AI Conversation e LangGraph

O alvo especificado para `ai-processing` e executar LangGraph no processo `worker-ai`, nao no request HTTP. O estado atual ainda nao satisfaz esse alvo: `AiAgentModule` nao implementa o grafo e o processor de AI apenas valida eventos. O fluxo automatico legado foi mantido desligado por configuracao durante a retirada do banco anterior.

Fluxo alvo:

```text
inbound message persistida
  -> CortexEvent com idempotencyKey
  -> ai-processing
  -> worker-ai
  -> LangGraph
       -> PostgreSQL checkpointer (retomada)
       -> AgentRun domain audit (resultado de negocio)
       -> OutboundMessagingPort (Meta/Evolution)
```

Regras de desenho:

- o grafo pertence ao bounded context `AI Conversation`;
- schemas TypeScript/Zod definem estado, decisoes e resultados das tools;
- cada node deve aceitar estado artificial em teste sem exigir a execucao do node anterior;
- `AiModelPort` isola o provider do modelo e `OutboundMessagingPort` isola o provider de mensagem;
- `thread_id`, checkpointer PostgreSQL e efeitos idempotentes sao obrigatorios para producao;
- Redis/BullMQ transporta trabalho; PostgreSQL e a fonte da verdade.

A retirada do Supabase e a implantacao do grafo sao especificadas em `openspec/changes/langgraph-postgres-production-runtime/` e resumidas em `docs/langgraph-postgres-production-plan.md`.

## Redis

Redis tem dois papeis:

- fila BullMQ com prefixo `bull:<ambiente>`;
- cache distribuido com prefixo `cc:<ambiente>:cache`.

Cache nunca e fonte da verdade. Secrets nao devem ser armazenados em claro no Redis.

## Cache

Convencao de chave:

```text
cc:{env}:{domain}:{entity}:{id}:{purpose}:v1
```

TTLs iniciais:

- permissoes/acesso: 60s;
- status de integracoes: 30s;
- read models frequentes: 60-300s;
- onboarding/OAuth state: 10-30min;
- rate limit/idempotencia temporaria: 24h.

## Observabilidade minima

Todo worker deve logar:

- `queueName`;
- `jobId`;
- `eventType`;
- `requestId`;
- `attempt`;
- `durationMs`;
- `processor`;
- resultado.

Endpoints internos:

- `GET /health` — liveness público mínimo;
- `GET /health/diagnostics` — diagnóstico autenticado de dependências,
  filas e workers, sem mensagens de exceção ou configuração sensível.
