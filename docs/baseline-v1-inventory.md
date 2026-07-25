# Inventário do baseline MedCortex v1

**Executado em:** 25 de julho de 2026  
**Escopo:** tarefa OpenSpec 0.1, antes da inicialização do novo Git  
**Regra:** nenhum valor de `.env` ou segredo é registrado neste documento.

## 1. Inventário de arquivos

- 396 arquivos candidatos examinados antes da criação deste documento;
- 22.584.973 bytes no snapshot pré-bootstrap;
- diretórios excluídos: `node_modules`, `dist`, `build`, `.git`, `.tmp`,
  `.deploy`, `.pnpm-store`, `.vercel` e caches;
- arquivos `.env*` excluídos do inventário de conteúdo;
- assets binários excluídos do scan textual de segredos.

Arquivos locais sensíveis ou fora do baseline encontrados:

| Arquivo | Tamanho | Decisão |
| --- | ---: | --- |
| `.env.local` | 2.956 bytes | ignorar; nunca versionar |
| `.env.homolog` | 2.193 bytes | ignorar; nunca versionar |
| `.env.production` | 2.060 bytes | ignorar; nunca versionar |
| `medcortex-inicial.bundle` | 15.586.379 bytes | ignorar; não importar sem aprovação de proveniência |

Nenhum certificado, private key, dump ou backup adicional foi encontrado fora
de diretórios já excluídos.

## 2. Hashes SHA-256 do snapshot pré-bootstrap

| Caminho | SHA-256 |
| --- | --- |
| `package.json` | `83D68779CE967BD527C9BB807A5F71C70769948B35610A79FBF24384169C9D88` |
| `pnpm-lock.yaml` | `758F7B34EB32E9475ADD054C23E6FE1FD228ACCE1823B5AF71EAD5121A5662BF` |
| `pnpm-workspace.yaml` | `8A732A90F94D2114F0854404A6EAD70ED28FFEEFE6D8D8209AF661C2A42DF958` |
| `Dockerfile` | `A2DAE4F37A4C62DC15AE89DCE3273428558AEF91ED732E8F8A378E9E5642F6CA` |
| `docker-compose.yml` | `6994BD5624844C66EB312FC65ABB76934712DDF41A992CAC0BF0B069A87CD900` |
| `apps/medcortex-api/Dockerfile` | `49115509C41ECF65A36B229D9F8993ABEFD553928D712B4795F93CCB4F8642A5` |
| `apps/medcortex-api/sql/migrations/0001_application_baseline.sql` | `E4630493E6EF1650ACDF9E021AF9DC80EBBA6752EB173B71652A22B3EAF0A9DA` |
| `medcortex-inicial.bundle` | `7304195168F3E064F1E32957F395ECC112510F37F5B63AC8EC9DDC26BCCD3BCA` |

O bundle local anuncia `refs/heads/master`/`HEAD` no commit
`d8573b5f7ae77da967cd7a987f9d46634f8cfe54`. Isso registra identidade, não
proveniência; ele permanece fora do baseline.

## 3. Scan de segredos

Ferramentas dedicadas (`gitleaks`, `trufflehog`, `detect-secrets`) não estavam
instaladas. Foi executado um scan local conservador que:

- examinou 388 arquivos de texto;
- detectou markers de private key e formatos conhecidos de GitHub, Google,
  AWS e Slack;
- detectou literais atribuídos a campos `password`, `secret`, `api_key`,
  `access_token`, `refresh_token` e `private_key`;
- leu valores sensíveis dos três `.env*` somente em memória e procurou sua
  reutilização exata no restante do workspace;
- imprimiu apenas regra, arquivo e linha, nunca o valor.

Resultado:

- zero padrões de segredo encontrados;
- zero reutilizações de valores sensíveis dos `.env*` em arquivos candidatos.

Este scan habilita o bootstrap local, mas não substitui o secret scanning
dedicado previsto na tarefa 10.5 e no CI remoto.

## 4. Licenças

- `package.json` declara licença `MIT`;
- não existe arquivo `LICENSE` no baseline;
- 96 dependências diretas/development instaladas foram inventariadas;
- resumo: 86 MIT, 5 Apache-2.0, 1 ISC, 1 MIT-0, 1 Unlicense, 1 pacote
  workspace `UNLICENSED` e 1 manifesto sem licença declarada;
- `cortexos-contracts` é o pacote workspace `UNLICENSED`;
- `@builder.io/vite-plugin-jsx-loc@0.1.1` não declara licença no manifesto local.

A escolha do titular/texto do `LICENSE` e a avaliação do plugin sem licença
declarada permanecem pendências de governança; não serão inventadas durante o
bootstrap.

## 5. Política aplicada antes do primeiro commit

`.gitignore` passa a excluir:

- `.env*`;
- bundles, dumps, backups e SQL comprimido;
- certificados e chaves privadas comuns;
- dependências, builds, caches e artefatos de deploy.

Antes do primeiro commit, `git status --ignored` e `git check-ignore` devem
confirmar a exclusão dos três `.env*` e do bundle.

