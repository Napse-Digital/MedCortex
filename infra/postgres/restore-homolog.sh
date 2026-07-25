#!/bin/sh
set -eu

: "${ENV_FILE:?Set ENV_FILE to the homolog stack env file.}"
: "${COMPOSE_FILE:=deploy/hostinger/docker-compose.yml}"
: "${BACKUP_OBJECT_KEY:?Set BACKUP_OBJECT_KEY to the encrypted dump key.}"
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
if [ "${APP_ENV:-}" != "homolog" ]; then
  printf '%s\n' "Restore script is restricted to APP_ENV=homolog." >&2
  exit 1
fi

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

docker run --rm \
  -e AWS_ACCESS_KEY_ID -e AWS_SECRET_ACCESS_KEY -e AWS_DEFAULT_REGION="${AWS_DEFAULT_REGION:-us-east-1}" \
  -v "$tmp:/backup" amazon/aws-cli \
  --endpoint-url "$BACKUP_S3_ENDPOINT" \
  s3 cp "s3://${BACKUP_S3_BUCKET}/${BACKUP_OBJECT_KEY}" /backup/database.dump.enc

openssl enc -d -aes-256-cbc -pbkdf2 \
  -pass env:BACKUP_ENCRYPTION_PASSPHRASE \
  -in "$tmp/database.dump.enc" \
  -out "$tmp/database.dump"

cat "$tmp/database.dump" | docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T postgres \
  pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner --no-privileges

printf '%s\n' "Restore completed in homolog: ${BACKUP_OBJECT_KEY}"
