# Rotação de Secrets

Os secrets reais devem ficar fora do Git em:

- `/opt/cliniccortex/env/staging.env`
- `/opt/cliniccortex/env/production.env`

Permissões esperadas:

```bash
chown deploy:deploy /opt/cliniccortex/env/*.env
chmod 600 /opt/cliniccortex/env/*.env
```

Rotacionar por ambiente, nesta ordem:

1. Criar novo secret no provedor externo.
2. Atualizar o arquivo `.env` do ambiente na VPS.
3. Recriar containers com `docker compose --env-file ... up -d --build`.
4. Validar `/health` e smoke das integrações afetadas.
5. Revogar o secret antigo no provedor.

