# Runbook: Redis, BullMQ e Workers

## Validacao rapida

1. Verificar API:

```bash
curl -i http://127.0.0.1:3002/health
curl -i \
  -H "Authorization: Bearer ${DIAGNOSTICS_TOKEN}" \
  http://127.0.0.1:3002/health/diagnostics
```

2. Verificar containers:

```bash
docker compose ps
docker logs --tail 100 cliniccortex-redis-<ambiente>
docker logs --tail 100 cliniccortex-worker-billing-<ambiente>
```

## Alertas operacionais

Investigar imediatamente quando:

- diagnóstico autenticado informa Redis com status `error`;
- fila tem muitos `failed`;
- `oldestJobAgeMs` cresce continuamente;
- worker nao emite logs de processamento;
- webhook retorna `5xx`;
- jobs atingem o limite de tentativas.

## Redis

Configuracao esperada:

- privado na rede Docker;
- sem porta publica;
- AOF habilitado;
- `appendfsync everysec`;
- `maxmemory-policy noeviction`.

## Workers

Em desenvolvimento local, o compose usa um worker unico com `WORKER_ROLE=all`
para reduzir containers. Em homologacao/producao, o compose da VPS sobe
workers separados por dominio (`worker-billing`, `worker-calendar`,
`worker-whatsapp`, `worker-notifications` e `worker-ai`).

## DLQ

A fila `dead-letter` existe como destino operacional planejado. Na v1, o foco e retry/backoff e logs. Na v2, falhas finais devem ser republicadas para `dead-letter` com motivo, fila original e payload original.
