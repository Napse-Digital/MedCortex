# Inventario para retirada do Supabase

Data: 2026-05-26

> **Status em 2026-07-25:** evidência histórica ainda válida para provar a
> ausência de runtime Supabase. Não define o produto v1, OAuth Google nem a
> topologia final de homologação/produção. Consulte
> [`PRD-medcortex-v1.md`](./PRD-medcortex-v1.md).

Nao existem dados ou usuarios de producao; registros atuais sao descartaveis. A equivalencia sera comprovada por migrations, seeds e testes em PostgreSQL.

| Area | Dependencia original | Estado no worktree |
| --- | --- | --- |
| Frontend auth | client, contexto, callback e leitura de sessao do provider | Substituido por `/auth/*`, cookie `HttpOnly`, CSRF e paginas de convite/reset |
| Frontend dados | CRUD/RPC direto de clinicas, pacientes, agenda, servicos e notificacoes | Substituido por clientes CortexOS-API e endpoints explicitos |
| Backend team/auth | repository e auth do provider | Substituido por `IdentityAccessPort`, adapter PostgreSQL, Argon2id e SMTP |
| Backend billing | repository via SDK | Substituido por `BillingPort` PostgreSQL |
| Backend messaging/agent | repository de mensagens/filas | Substituido por `MessagingPort` PostgreSQL; agente automatico bloqueado ate LangGraph |
| Dados | schema anterior e dados apenas de teste | Baseline SQL e seed homolog implementados; ensaio/restore ainda pendentes |
| Config/deploy | variaveis, secrets e compose do provider | Removidos do runtime; PostgreSQL/auth/SMTP configurados; pipeline transfere imagem API preconstruida, pendente de execucao em homologacao |
| Dependencia | SDK JavaScript do provider | Removido de `package.json`/lockfile e do source compilado |

## Gate de retirada

- Nenhum import de SDK Supabase em source compilado.
- Nenhuma variavel ou secret Supabase exigida por frontend, API, worker, compose ou CI/CD.
- Frontend opera apenas via CortexOS-API; adicionar comprovacao E2E de bloqueio de requests antes do go-live.
- Banco homolog deve subir de zero por migrations/seeds e ter restore de backup comprovado antes do go-live.
- Referencias historicas em documentos e migrations antigas nao sao dependencia executavel.
