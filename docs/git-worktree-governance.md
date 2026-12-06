# Governança Git e worktrees — MedCortex v1

## Estado do repositório

- Remote oficial e privado:
  `https://github.com/Napse-Digital/MedCortex.git`.
- `main`: somente promoção de uma versão validada.
- `homolog`: integração e validação dos workstreams.
- `baseline-v1-audit`: tag anotada do primeiro commit auditado; não mover.
- `CODEOWNERS` e template de PR são obrigatórios como processo.

As regras de `main` e `homolog` estão configuradas para exigir PR, aprovação,
check `validate`, branch atualizada, conversas resolvidas e histórico linear,
sem bypass, force-push ou deleção. O plano gratuito da organização não aplica
essas regras a repositórios privados e o GitHub as exibe como `Not enforced`.
O owner aceitou explicitamente esse risco em 2026-07-25. Portanto:

- não é permitido afirmar que as branches estão tecnicamente protegidas;
- push direto e force-push continuam proibidos por política do projeto;
- todo merge deve conservar evidência do CI e revisão;
- um futuro upgrade para Team/Enterprise deve ser seguido de nova verificação.

## Convenção

Toda vertical usa `feature/<dominio>-<objetivo>`, somente com letras ASCII
minúsculas e hífens:

```text
feature/security-platform-hardening
feature/agenda-scheduling-agent
feature/integrations-google-oauth
```

Cada branch pertence a exatamente um worktree. Não reutilizar branches entre
verticais, não misturar correções incidentais e não restaurar o bundle antigo.

## Fluxo

1. Confirmar que as dependências da vertical já entraram em `homolog`.
2. Atualizar o worktree por fast-forward/rebase antes de iniciar código.
3. Implementar somente os itens OpenSpec vinculados à vertical.
4. Executar checks locais proporcionais ao risco e registrar os resultados.
5. Abrir PR pequeno para `homolog`, usando o template do repositório.
6. Promover `homolog` para `main` somente por PR de release.
7. Remover o worktree apenas depois do merge, com árvore limpa e branch remota
   verificada.

Mudanças de schema são serializadas. W2 possui precedência; qualquer vertical
que dependa de migration deve rebasear depois do merge da migration anterior.

## Registro de worktrees

O diretório local é irmão do checkout principal:
`../MedCortex-worktrees/`. Ele não é conteúdo versionado.

| Ordem | Diretório | Branch | Dependência | Estado |
| --- | --- | --- | --- | --- |
| W0 | `w0-platform` | `feature/platform-reproducible-baseline` | nenhuma | integrado em `homolog` pelo PR #1 (`54b7484`) |
| W1 | `w1-security` | `feature/security-observability-hardening` | W0/W2 | 1.3 integrada pelo PR #3 (`b5de57b`); 1.4 integrada pelo PR #4 (`46df443`); 1.5 concluída localmente e aguardando PR |
| W2 | `w2-data` | `feature/data-tenant-integrity` | W0 | integrado em `homolog` pelo PR #2 (`38251eb`) |
| W3 | `w3-ui-settings` | `feature/ui-app-shell-settings` | W1/W2 | aguardando |
| W4 | `w4-operations` | `feature/operations-dashboard-services` | W2/W3 | aguardando |
| W5 | `w5-messaging` | `feature/messaging-onboarding-whatsapp` | W1/W2 | aguardando |
| W6 | `w6-agenda` | `feature/agenda-scheduling-agent` | W2/W4/W5 | aguardando |
| W7 | `w7-ai-chat` | `feature/ai-operational-chat` | W6 | aguardando |
| W8 | `w8-finance` | `feature/finance-clinic-ledger` | W1/W2/W3 | aguardando |
| W9 | `w9-google-oauth` | `feature/integrations-google-oauth` | W1/W2/W3 | aguardando |
| W10 | `w10-privacy` | `feature/privacy-landing-cookie-consent` | W1 | aguardando |
| W11 | `w11-release` | `feature/release-v1-gates` | W3–W10 | aguardando |

Criar todos os worktrees não autoriza implementação paralela fora da ordem de
dependências. Apenas o workstream indicado como `próximo` pode começar.

## Conteúdo mínimo de cada PR

- objetivo e itens OpenSpec;
- owner técnico/especialidade;
- impacto de migrations e compatibilidade;
- testes e evidências;
- observabilidade;
- feature flag e rollback;
- checklist de segurança e privacidade;
- riscos residuais explicitamente aceitos.
