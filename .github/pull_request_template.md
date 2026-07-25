## Objetivo

Descreva o problema resolvido e o resultado observável desta mudança.

## OpenSpec e escopo

- Change:
- Tarefa(s):
- Módulo:
- Fora do escopo:

## Segurança, privacidade e dados

- [ ] Não inclui `.env*`, credenciais, tokens, certificados, dumps ou dados reais.
- [ ] Autorização e isolamento por `clinic_id` foram revisados quando aplicável.
- [ ] JWT, cookies `HttpOnly`/`Secure`/`SameSite`, OAuth e CSRF foram revisados quando aplicável.
- [ ] Tokens OAuth permanecem criptografados no servidor e não entram no JWT ou navegador.
- [ ] Rate limit, auditoria e tratamento seguro de erros foram avaliados.
- [ ] Migrações possuem caminho de rollback e foram testadas em banco descartável.

## Verificação

- [ ] Typecheck web.
- [ ] Typecheck API.
- [ ] Typecheck/contracts.
- [ ] Testes API/contracts.
- [ ] Migrations e seed em banco limpo.
- [ ] Build web/API e imagens, quando afetados.
- [ ] Evidência visual desktop/mobile anexada, quando houver UI.
- [ ] Fluxos negativos e limites de plano cobertos.

Comandos executados e resultados:

```text

```

## Entrega

- Feature flag:
- Estratégia de rollout:
- Estratégia de rollback:
- Observabilidade/alertas:
- Dependências externas:

## Checklist final

- [ ] O diff corresponde somente ao escopo declarado.
- [ ] A documentação e o OpenSpec foram atualizados.
- [ ] Compatibilidade com `homolog` e produção foi verificada.
- [ ] Não há mudanças destrutivas ou dependências ocultas sem registro.
