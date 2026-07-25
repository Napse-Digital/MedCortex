#!/bin/sh
set -eu

: "${ENV_FILE:?Set ENV_FILE to the homolog or production stack env file.}"
: "${COMPOSE_FILE:=deploy/hostinger/docker-compose.yml}"
: "${BACKUP_ENCRYPTION_PASSPHRASE:?Set BACKUP_ENCRYPTION_PASSPHRASE.}"
: "${BACKUP_S3_BUCKET:?Set BACKUP_S3_BUCKET.}"
: "${BACKUP_S3_ENDPOINT:?Set BACKUP_S3_ENDPOINT.}"
: "${AWS_ACCESS_KEY_ID:?Set AWS_ACCESS_KEY_ID.}"
: "${AWS_SECRET_ACCESS_KEY:?Set AWS_SECRET_ACCESS_KEY.}"

set -a
. "$ENV_FILE"
set +a

: "${POSTGRES_DB:?POSTGRES_DB missing in ENV_FILE.}"
: "${POSTGRES_USER:?POSTGRES_USER missing in ENV_FILE.}"
: "${APP_ENV:?APP_ENV missing in ENV_FILE.}"

timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
key="${BACKUP_S3_PREFIX:-cliniccortex}/${APP_ENV}/postgres-${timestamp}.dump.enc"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T postgres \
  pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom > "$tmp/database.dump"

openssl enc -aes-256-cbc -pbkdf2 -salt \
  -pass env:BACKUP_ENCRYPTION_PASSPHRASE \
  -in "$tmp/database.dump" \
  -out "$tmp/database.dump.enc"

docker run --rm \
  -e AWS_ACCESS_KEY_ID -e AWS_SECRET_ACCESS_KEY -e AWS_DEFAULT_REGION="${AWS_DEFAULT_REGION:-us-east-1}" \
  -v "$tmp:/backup:ro" amazon/aws-cli \
  --endpoint-url "$BACKUP_S3_ENDPOINT" \
  s3 cp /backup/database.dump.enc "s3://${BACKUP_S3_BUCKET}/${key}"

printf '%s\n' "Backup uploaded: s3://${BACKUP_S3_BUCKET}/${key}"
