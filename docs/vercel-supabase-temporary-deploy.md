# Homologacao temporaria MedCortex: Vercel + PostgreSQL hospedado

> **Política vigente em 2026-07-25:** Vercel é exclusivamente homologação.
> Não criar alias, secrets ou ambiente produtivo nessa plataforma. A promoção
> para produção segue o pipeline self-hosted aprovado no PRD v1. O uso de
> Supabase como PostgreSQL hospedado é uma opção histórica de homologação, não
> uma dependência canônica nem autorização para usar Supabase Auth/SDK.

Este deploy publica o frontend e a API no mesmo projeto Vercel, com Supabase usado somente como PostgreSQL hospedado. Nao use Supabase Auth, SDK Supabase, `VITE_SUPABASE_*` ou `SUPABASE_*`.

## Build Vercel

- Install command: `pnpm install --frozen-lockfile`
- Build command: `pnpm api:build && pnpm build`
- Output directory: `apps/medcortex-web/dist/public`
- API: Vercel Function em `/api/*`, encaminhada para o NestJS compilado.

## Variaveis Vercel

Frontend/build para o deploy temporario em um unico dominio de app:

```text
VITE_APP_ENV=homolog
VITE_PUBLIC_LANDING_ORIGIN=https://medcortex.app.br
VITE_PUBLIC_APP_ORIGIN=https://medcortex.app.br
VITE_INTERNAL_SERVICE_ORIGIN=
```

API/runtime:

```text
APP_ENV=homolog
DATABASE_URL=<Supabase transaction pooler>
DATABASE_SSL=true
TRUST_PROXY_HOPS=1
RATE_LIMIT_KEY_SECRET=<secret aleatório com pelo menos 32 caracteres>
DIAGNOSTICS_TOKEN=<secret operacional distinto com pelo menos 32 caracteres>
PUBLIC_LANDING_ORIGIN=https://medcortex.app.br
PUBLIC_APP_ORIGIN=https://medcortex.app.br
PUBLIC_WA_ORIGIN=https://medcortex.app.br
PUBLIC_SIGNUP_ENABLED=true
SESSION_COOKIE_NAME=medcortex_session
CSRF_COOKIE_NAME=medcortex_csrf
```

Nao configurar neste deploy temporario:

```text
REDIS_URL
ATIVAR_MODULOS_CONGELADOS
WHATSAPP_*
BILLING_*
GEMINI_*
ASAAS_*
GOOGLE_CALENDAR_*
VITE_SUPABASE_*
SUPABASE_*
```

## Supabase

1. Criar projeto Supabase.
2. Copiar a connection string do pooler em transaction mode para `DATABASE_URL` no runtime Vercel.
3. Usar direct connection ou session pooler para rodar migrations.
4. Definir `DATABASE_SSL=true`.
5. Rodar migrations SQL, incluindo `apps/medcortex-api/sql/migrations/0004_public_signup_attempts.sql`.
6. Nao rodar seed de homologacao publica.

## Dominios

Adicionar no projeto Vercel:

```text
medcortex.app.br
```

No DNS autoritativo da Cloudflare para `medcortex.app.br`, apontar o apex conforme os valores exibidos pela Vercel.

## Smoke test

Validar depois do preview e do deploy de homologacao:

- `GET /api/health`
- `GET /api/health/diagnostics` com
  `Authorization: Bearer <DIAGNOSTICS_TOKEN>`
- `GET /api/health/diagnostics` sem credencial retornando `401`
- signup publico em `https://medcortex.app.br/signup`
- login, sessao, logout e CSRF
- onboarding criando clinica
- dashboard, pacientes, agenda e servicos
- deep links: `/login`, `/signup`, `/dashboard`, `/onboarding/2`
- `PUBLIC_SIGNUP_ENABLED=false` bloqueando cadastro
- limite por IP/e-mail retornando 429
- navegador sem requests para Supabase
