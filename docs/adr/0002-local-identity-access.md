# ADR 0002: Identity & Access proprio na CortexOS-API

Data: 2026-05-26
Status: Aceita

Implementacao: endpoints, cookie/CSRF, adapter PostgreSQL, paginas de convite/reset e `TransactionalEmailPort` SMTP foram adicionados; a comprovacao E2E e o envio SMTP de homologacao permanecem gates.

## Decisao

Supabase Auth sera substituido antes do primeiro go-live por autenticacao propria no bounded context `Identity & Access`.

- Credenciais por email/senha armazenam somente hashes Argon2id.
- Sessoes sao tokens opacos; somente o hash e persistido, e o token e enviado em cookie `HttpOnly`, `Secure` fora de local e `SameSite=Lax`.
- Mutacoes autenticadas exigem verificacao CSRF/origem.
- O administrador cria convites; convite e reset usam tokens unicos com expiracao e consumo registrado.
- Magic-link de login fica fora desta entrega e podera ser adicionado sobre os mesmos aggregates posteriormente.
- Nao ha ponte, importacao de hash ou sessao Supabase porque nao existem contas produtivas.
- O pacote `argon2` permanece aprovado condicionalmente: seu build nativo deve estar em allowlist explicita do pnpm, ocorrer dentro da imagem construida em CI e passar por smoke Argon2id no runtime `node:22-alpine` antes de deploy. Falha bloqueia release; uma alternativa exige decisao separada.

## Consequencias

- Membership e autorizacao multi-clinica sao sempre decididas pela API.
- O frontend deixa de armazenar bearer tokens e envia cookies apenas para a CortexOS-API.
- O envio real de convites/reset depende de adapter SMTP configurado antes do go-live.
