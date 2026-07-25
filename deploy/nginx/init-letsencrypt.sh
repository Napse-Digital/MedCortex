#!/usr/bin/env sh
set -eu

PROJECT_DIR="${PROJECT_DIR:-$(pwd)}"
COMPOSE_FILE="${COMPOSE_FILE:-}"
if [ -z "$COMPOSE_FILE" ]; then
  if [ -f "$PROJECT_DIR/docker-compose.edge.yml" ]; then
    COMPOSE_FILE="docker-compose.edge.yml"
  else
    COMPOSE_FILE="deploy/nginx/docker-compose.edge.yml"
  fi
fi
ACME_EMAIL="${ACME_EMAIL:-infra@cliniccortex.com.br}"
CERTBOT_STAGING="${CERTBOT_STAGING:-false}"
CERTBOT_SCOPE="${CERTBOT_SCOPE:-all}"
LETSENCRYPT_VOLUME="${LETSENCRYPT_VOLUME:-cliniccortex-letsencrypt}"
CERTBOT_WEBROOT_DIR="${CERTBOT_WEBROOT_DIR:-/opt/cliniccortex/certbot/www}"
LETSENCRYPT_DIR="${LETSENCRYPT_DIR:-/opt/cliniccortex/letsencrypt}"
NGINX_LOG_DIR="${NGINX_LOG_DIR:-/opt/cliniccortex/logs/nginx}"
export CERTBOT_WEBROOT_DIR LETSENCRYPT_DIR NGINX_LOG_DIR

PRODUCTION_CERT_NAME="cliniccortex-production"
PRODUCTION_DOMAINS="cliniccortex.com.br www.cliniccortex.com.br app.cliniccortex.com.br wa.cliniccortex.com.br adm.cliniccortex.com.br"
HOMOLOG_CERT_NAME="cliniccortex-homolog"
HOMOLOG_DOMAINS="hml-cliniccortex.com.br hml-app.cliniccortex.com.br wa-hml.cliniccortex.com.br"

case "$CERTBOT_SCOPE" in
  all | homolog | production) ;;
  *)
    echo "Invalid CERTBOT_SCOPE: $CERTBOT_SCOPE. Use all, homolog or production." >&2
    exit 1
    ;;
esac

compose() {
  docker compose -f "$COMPOSE_FILE" "$@"
}

domain_args() {
  for domain in $1; do
    printf ' -d %s' "$domain"
  done
}

create_dummy_cert() {
  cert_name="$1"
  first_domain="$2"
  docker run --rm \
    -v "$LETSENCRYPT_VOLUME:/etc/letsencrypt" \
    alpine:3.20 sh -c \
    "apk add --no-cache openssl >/dev/null && mkdir -p /etc/letsencrypt/live/$cert_name && openssl req -x509 -nodes -newkey rsa:2048 -days 1 -keyout /etc/letsencrypt/live/$cert_name/privkey.pem -out /etc/letsencrypt/live/$cert_name/fullchain.pem -subj /CN=$first_domain" >/dev/null 2>&1
}

ensure_dummy_cert() {
  cert_name="$1"
  first_domain="$2"
  if docker run --rm \
    -v "$LETSENCRYPT_VOLUME:/etc/letsencrypt" \
    alpine:3.20 sh -c \
    "test -s /etc/letsencrypt/live/$cert_name/privkey.pem && test -s /etc/letsencrypt/live/$cert_name/fullchain.pem" >/dev/null 2>&1; then
    return 0
  fi
  create_dummy_cert "$cert_name" "$first_domain"
}

clear_cert() {
  cert_name="$1"
  docker run --rm \
    -v "$LETSENCRYPT_VOLUME:/etc/letsencrypt" \
    alpine:3.20 sh -c \
    "rm -rf /etc/letsencrypt/live/$cert_name /etc/letsencrypt/archive/$cert_name /etc/letsencrypt/renewal/$cert_name.conf"
}

issue_cert() {
  cert_name="$1"
  domains="$2"
  staging_arg=""
  if [ "$CERTBOT_STAGING" = "true" ]; then
    staging_arg="--staging"
  fi

  # shellcheck disable=SC2086
  compose run --rm certbot certonly \
    --webroot \
    --webroot-path /var/www/certbot \
    --email "$ACME_EMAIL" \
    --agree-tos \
    --no-eff-email \
    --force-renewal \
    --cert-name "$cert_name" \
    $staging_arg \
    $(domain_args "$domains")
}

cd "$PROJECT_DIR"
docker network create cliniccortex-edge >/dev/null 2>&1 || true
mkdir -p "$CERTBOT_WEBROOT_DIR" "$LETSENCRYPT_DIR" "$NGINX_LOG_DIR/production" "$NGINX_LOG_DIR/homolog"
compose create --no-start nginx-edge >/dev/null

ensure_dummy_cert "$PRODUCTION_CERT_NAME" "cliniccortex.com.br"
ensure_dummy_cert "$HOMOLOG_CERT_NAME" "hml-cliniccortex.com.br"

compose up -d nginx-edge

if [ "$CERTBOT_SCOPE" = "production" ] || [ "$CERTBOT_SCOPE" = "all" ]; then
  clear_cert "$PRODUCTION_CERT_NAME"
  issue_cert "$PRODUCTION_CERT_NAME" "$PRODUCTION_DOMAINS"
fi

if [ "$CERTBOT_SCOPE" = "homolog" ] || [ "$CERTBOT_SCOPE" = "all" ]; then
  clear_cert "$HOMOLOG_CERT_NAME"
  issue_cert "$HOMOLOG_CERT_NAME" "$HOMOLOG_DOMAINS"
fi

compose exec nginx-edge nginx -s reload
