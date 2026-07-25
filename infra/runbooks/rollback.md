# Rollback

Rollback mínimo na VPS:

1. Identificar o último commit/release funcional.
2. Fazer checkout do release anterior em `/opt/cliniccortex/app`.
3. Rodar `docker compose --env-file /opt/cliniccortex/env/<ambiente>.env up -d --build`.
4. Validar frontend, `/health`, `/team/*`, `/whatsapp/*` e `/webhooks/*`.
5. Registrar o incidente e o commit revertido.

