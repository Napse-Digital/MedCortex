# PostgreSQL backup e restore

Este procedimento e obrigatorio antes do primeiro go-live. Homologacao e producao usam buckets/prefixos, databases, roles e secrets distintos.

## Pre-requisitos

- stack do ambiente em execucao com o servico `postgres` saudavel;
- `docker`, `docker compose` e `openssl` instalados na VPS;
- bucket S3-compatible fora da VPS com credenciais de escrita/leitura restritas;
- passphrase de criptografia armazenada como secret separado das credenciais PostgreSQL.

## Backup criptografado

```sh
ENV_FILE=/opt/cliniccortex/env/homolog.env \
BACKUP_ENCRYPTION_PASSPHRASE="$BACKUP_ENCRYPTION_PASSPHRASE" \
BACKUP_S3_ENDPOINT="$BACKUP_S3_ENDPOINT" \
BACKUP_S3_BUCKET="$BACKUP_S3_BUCKET" \
AWS_ACCESS_KEY_ID="$AWS_ACCESS_KEY_ID" \
AWS_SECRET_ACCESS_KEY="$AWS_SECRET_ACCESS_KEY" \
sh infra/postgres/backup.sh
```

O script produz um dump custom PostgreSQL, criptografa com AES-256/PBKDF2 e envia apenas o artefato criptografado para armazenamento externo.

## Ensaio de restore em homologacao

O restore abaixo recusa qualquer env diferente de `APP_ENV=homolog`. Executa-lo em uma homologacao descartavel, validar login/clinica/agenda/billing/messaging e registrar data, objeto restaurado e evidencias de healthcheck.

```sh
ENV_FILE=/opt/cliniccortex/env/homolog.env \
BACKUP_OBJECT_KEY="cliniccortex/homolog/postgres-YYYYMMDDTHHMMSSZ.dump.enc" \
BACKUP_ENCRYPTION_PASSPHRASE="$BACKUP_ENCRYPTION_PASSPHRASE" \
BACKUP_S3_ENDPOINT="$BACKUP_S3_ENDPOINT" \
BACKUP_S3_BUCKET="$BACKUP_S3_BUCKET" \
AWS_ACCESS_KEY_ID="$AWS_ACCESS_KEY_ID" \
AWS_SECRET_ACCESS_KEY="$AWS_SECRET_ACCESS_KEY" \
sh infra/postgres/restore-homolog.sh
```

## Gate

O primeiro deploy de producao fica bloqueado ate existir evidencia de backup externo criptografado e restore funcional em homologacao. Restore de producao exige procedimento separado, janela aprovada e identificacao explicita do database alvo.
