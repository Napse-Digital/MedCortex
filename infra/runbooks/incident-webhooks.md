# Incidentes de Webhooks

Verificar nesta ordem:

1. Logs do `cortexos-api`.
2. Status do Nginx edge.
3. Validação de assinatura/token do provedor.
4. Tamanho das filas Redis/BullMQ.
5. Jobs com falha ou DLQ.
6. Rate limit, timeout ou `401/403` no provedor externo.

Rotas públicas planejadas:

- `POST /webhooks/meta`
- `POST /webhooks/asaas`
- `POST /webhooks/google-calendar`

Compatibilidade mantida:

- `GET /whatsapp/meta/webhook`
- `POST /whatsapp/meta/webhook`

Estado atual das filas:

- `billing-events` e `calendar-sync-events` possuem consumers mínimos BullMQ que validam e registram os eventos recebidos.
- A `dead-letter` queue está prevista, mas ainda não tem processor operacional dedicado nesta fase.
- Enquanto a DLQ dedicada não existir, investigar jobs com falha diretamente no BullMQ/Redis e nos logs do `worker`.
