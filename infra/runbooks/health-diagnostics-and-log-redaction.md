# Health, diagnóstico autenticado e redação de logs

## Contrato HTTP

- `GET /health` é liveness público e retorna somente `{"ok":true}`.
- `GET /health/diagnostics` é diagnóstico operacional server-to-server.
- Os endpoints públicos legados `/health/postgres`, `/health/redis`,
  `/health/queues` e `/health/workers` não existem mais.
- O diagnóstico exige `Authorization: Bearer <DIAGNOSTICS_TOKEN>`.
- Respostas de health e diagnóstico usam `Cache-Control: no-store`.

O diagnóstico informa apenas estado, latência, contadores de fila e
capacidades configuradas. URL de conexão, credenciais, prefixes, respostas de
provider e mensagens de exceção não são retornadas.

## Secret operacional

`DIAGNOSTICS_TOKEN` deve:

1. ser diferente de bootstrap, sessão, rate limit e tokens de provider;
2. ter pelo menos 32 caracteres em homologação e produção;
3. existir como secret separado nos GitHub Environments `homolog` e
   `production`;
4. ser enviado somente por operadores e monitores server-to-server;
5. nunca ser colocado em URL, browser, JWT, logs ou arquivos versionados;
6. ser rotacionado imediatamente após suspeita de exposição.

Exemplo de chamada sem persistir o token no histórico:

```sh
curl --fail --silent --show-error \
  --header "Authorization: Bearer ${DIAGNOSTICS_TOKEN}" \
  https://wa.example.com/health/diagnostics
```

## Logs

- Mensagens de log são constantes; erros entram apenas como `name`, `code` e
  `category`.
- Query string e fragmento são removidos do caminho registrado.
- Authorization, cookies, senhas, secrets, tokens, bodies, payloads, conteúdo
  de mensagens e PII são censurados.
- Requisições 4xx são `warn`; falhas 5xx são `error`.
- Respostas 5xx exibem mensagem pública genérica e nunca incluem `diagnostic`.
- A UI de erro não exibe stack trace; console detalhado fica restrito a
  desenvolvimento.

## Verificação

Antes de promover:

1. execute `pnpm check:api`, `pnpm check`, `pnpm test:api` e
   `pnpm test:observability-security`;
2. valide os composes de homologação e produção;
3. confirme `401` sem token e com token incorreto;
4. confirme `200` com o token correto;
5. injete mensagens/URLs sentinela em testes e confirme que não aparecem em
   resposta nem log;
6. rotacione o token pelo GitHub Environment, publique e invalide o anterior.
