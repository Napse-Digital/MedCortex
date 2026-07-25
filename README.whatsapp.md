# WhatsApp Cloud API na CortexOS-API

Este documento descreve apenas o runtime atual. A integracao publica de WhatsApp roda na CortexOS-API em NestJS e e exposta pelo Nginx edge.

## Fluxo atual

- Frontend chama `/api/whatsapp/*` no desenvolvimento local ou `wa-*` nos ambientes remotos.
- Nginx edge roteia `wa.cliniccortex.com.br` e `wa-hml.cliniccortex.com.br` para `cortexos-api:3002`.
- A CortexOS-API valida sessao, clinic access, assinatura Meta e payloads.
- Eventos lentos devem seguir o fluxo `controller -> CortexEvent -> BullMQ -> worker`.
- Persistencia de messaging usa o `MessagingPort` com adapter PostgreSQL; o runtime nao depende de provider de banco externo.

## Rotas principais

- `POST /whatsapp/connections/onboarding/session`
- `GET /whatsapp/connections/status?clinicId=...`
- `POST /whatsapp/connections/onboarding/complete`
- `GET /whatsapp/meta/webhook`
- `POST /whatsapp/meta/webhook`
- `POST /whatsapp/_drain`
- `POST /whatsapp/agent/_drain`
- `POST /whatsapp/messages/send`
- `POST /webhooks/meta`
- `POST /webhooks/evolution`
- `POST /webhooks/evolution/:eventSlug`

## Arquivos principais

- Backend: [cortexos-api/src/main.ts](C:/Users/Usuário/Desktop/cliniccortex/cortexos-api/src/main.ts)
- WhatsApp controller: [cortexos-api/src/modules/whatsapp/http/whatsapp.controller.ts](C:/Users/Usuário/Desktop/cliniccortex/cortexos-api/src/modules/whatsapp/http/whatsapp.controller.ts)
- WhatsApp service: [cortexos-api/src/modules/whatsapp/service.ts](C:/Users/Usuário/Desktop/cliniccortex/cortexos-api/src/modules/whatsapp/service.ts)
- Meta adapter: [cortexos-api/src/modules/integrations/meta/meta-whatsapp.adapter.ts](C:/Users/Usuário/Desktop/cliniccortex/cortexos-api/src/modules/integrations/meta/meta-whatsapp.adapter.ts)
- Evolution adapter: [cortexos-api/src/modules/integrations/evolution/evolution-whatsapp.adapter.ts](C:/Users/Usuário/Desktop/cliniccortex/cortexos-api/src/modules/integrations/evolution/evolution-whatsapp.adapter.ts)
- Adapter de persistencia: [cortexos-api/src/modules/messaging/infrastructure/postgres-messaging.adapter.ts](C:/Users/Usuário/Desktop/cliniccortex/cortexos-api/src/modules/messaging/infrastructure/postgres-messaging.adapter.ts)

## Variaveis principais

- `VITE_INTERNAL_SERVICE_ORIGIN`
- `PUBLIC_WA_ORIGIN`
- `META_APP_ID`
- `META_APP_SECRET`
- `META_GRAPH_VERSION`
- `META_EMBEDDED_SIGNUP_CONFIG_ID`
- `META_EMBEDDED_SIGNUP_REDIRECT_URI`
- `META_WEBHOOK_VERIFY_TOKEN`
- `META_WEBHOOK_APP_SECRET`
- `WHATSAPP_TOKEN_ENCRYPTION_KEY`
- `WHATSAPP_ENABLE_WORKERS`
- `WHATSAPP_ENABLE_AGENT`
- `WHATSAPP_DRAIN_TOKEN`
- `WHATSAPP_DRAIN_BATCH_SIZE`
- `WHATSAPP_AGENT_HISTORY_LIMIT`
- `WHATSAPP_AGENT_MODEL`
- `WHATSAPP_PROVIDER`
- `EVOLUTION_API_BASE_URL`
- `EVOLUTION_API_KEY`
- `EVOLUTION_INSTANCE_PREFIX`
- `EVOLUTION_WEBHOOK_TOKEN`
- `EVOLUTION_WEBHOOK_EVENTS`
- `GEMINI_API_KEY`

## Teste Evolution API

Meta Cloud API continua sendo o provider padrao. A Evolution API so entra quando `WHATSAPP_PROVIDER=evolution`.

Setup minimo para teste:

- hospedar Evolution API fora desta stack;
- configurar `EVOLUTION_API_BASE_URL` com a origem HTTP da Evolution;
- configurar `EVOLUTION_API_KEY` apenas no backend;
- configurar `EVOLUTION_WEBHOOK_TOKEN` e exigir o mesmo token no header `x-evolution-webhook-token` ou `Authorization: Bearer ...`;
- manter `PUBLIC_WA_ORIGIN` apontando para o host publico da CortexOS-API (`wa-hml` em homologacao);
- manter `EVOLUTION_WEBHOOK_EVENTS=MESSAGES_UPSERT,MESSAGES_UPDATE,SEND_MESSAGE,CONNECTION_UPDATE`.

Teste local com tunel publico:

1. Rode a CortexOS-API local em `http://localhost:3002`.
2. Abra um tunel para a API, por exemplo `ngrok http 3002`.
3. Defina `VITE_INTERNAL_SERVICE_ORIGIN` ou `PUBLIC_WA_ORIGIN` com a URL publica do tunel quando o fluxo precisar registrar webhook externo.
4. Configure `WHATSAPP_PROVIDER=evolution`, `EVOLUTION_API_BASE_URL`, `EVOLUTION_API_KEY`, `EVOLUTION_WEBHOOK_TOKEN` e `EVOLUTION_INSTANCE_PREFIX=cc-local` no env local. No compose local, o fallback de desenvolvimento para `EVOLUTION_WEBHOOK_TOKEN` e `local-evolution-webhook-token`.
5. A Evolution deve chamar `https://<tunel-publico>/webhooks/evolution`.

Webhook manual para smoke:

```bash
curl -i http://localhost:3002/webhooks/evolution \
  -H "Content-Type: application/json" \
  -H "x-evolution-webhook-token: ${EVOLUTION_WEBHOOK_TOKEN:-local-evolution-webhook-token}" \
  -d '{"event":"MESSAGES_UPSERT","instance":"cc-local-demo","data":{"key":{"id":"local-message-1"},"message":{"conversation":"teste"}}}'
```

Fluxo com Evolution:

1. `POST /whatsapp/connections/onboarding/session` cria ou reaproveita uma instancia com `integration: "WHATSAPP-BUSINESS"`, configura webhook e retorna estado/conexao.
2. `POST /whatsapp/connections/onboarding/complete` sincroniza o estado da instancia e persiste `provider = evolution_api`.
3. `POST /webhooks/evolution` e `POST /webhooks/evolution/:eventSlug` validam token, normalizam mensagens/status e persistem os eventos antes do `2xx`.
4. `POST /whatsapp/messages/send` envia por `POST /message/sendText/{instance}` quando a conexao da mensagem origem for `evolution_api`.

Limitacoes do teste:

- nao ha container Evolution neste repositorio;
- o agent automatico ainda usa o runtime antigo de envio oficial e deve ficar desligado durante o teste Evolution;
- o schema versionado inclui `whatsapp_connections.connection_metadata` no baseline PostgreSQL;
- se a Evolution nao aceitar headers customizados no webhook, ajuste manualmente a configuracao do servidor Evolution antes do smoke.

Rollback:

- definir `WHATSAPP_PROVIDER=meta`;
- reiniciar CortexOS-API;
- manter rotas Meta atuais sem alteracao;
- nao executar migration reversa.

## Comandos

```bash
pnpm check:cortexos
pnpm cortexos:build
pnpm stack:local
curl -f http://localhost:3002/health
```

## Diretriz arquitetural

Novos fluxos de WhatsApp nao devem executar integracoes lentas no request HTTP. O controller deve validar o minimo necessario, persistir ou enfileirar com sucesso e devolver resposta rapida. O processamento pesado pertence aos workers BullMQ.
