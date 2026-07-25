# ClinicCortex Nginx Edge

Esta pasta define o edge proxy publico da VPS. O Nginx fica responsavel por TLS, ACME webroot, roteamento publico e logs por dominio.

O runbook canonico de homologacao e promocao fica em `infra/runbooks/nginx-edge-cicd-checklist.md`. Use esse checklist antes de emitir certificado real ou promover `homolog` para `main`.

## Arquivos

- `docker-compose.edge.yml`: sobe `nginx-edge` e disponibiliza o servico manual `certbot`.
- `nginx.conf`: configuracao global de workers, conexoes, gzip e formato JSON de log.
- `conf.d/*.conf`: server blocks por ambiente e dominio.
- `init-letsencrypt.sh`: bootstrap inicial dos certificados reais.

## Bootstrap inicial

Na VPS:

```sh
cd /opt/cliniccortex/edge
docker network create cliniccortex-edge || true
CERTBOT_STAGING=true ACME_EMAIL=infra@cliniccortex.com.br sh init-letsencrypt.sh
```

Use `CERTBOT_SCOPE=homolog` para emitir apenas `hml-*`, `CERTBOT_SCOPE=production` para emitir apenas producao, ou `CERTBOT_SCOPE=all` para emitir os dois grupos.

Use `CERTBOT_STAGING=false` somente quando DNS e HTTP challenge estiverem confirmados.

Antes do bootstrap, confirme:

```sh
docker version
docker compose version
ss -lntp
docker ps --format '{{.Names}}'
```

Se houver qualquer proxy legado usando `80/443`, pare o container durante a janela de manutencao antes de subir `nginx-edge`.

## Validacao ACME

Depois de subir o edge com staging, crie um arquivo no webroot e valide por HTTP publico:

```sh
mkdir -p /opt/cliniccortex/certbot/www/.well-known/acme-challenge
printf 'ok\n' > /opt/cliniccortex/certbot/www/.well-known/acme-challenge/cliniccortex-edge-health.txt
curl -f http://wa-hml.cliniccortex.com.br/.well-known/acme-challenge/cliniccortex-edge-health.txt
curl -f http://hml-cliniccortex.com.br/.well-known/acme-challenge/cliniccortex-edge-health.txt
curl -f http://wa.cliniccortex.com.br/.well-known/acme-challenge/cliniccortex-edge-health.txt
```

## Renovacao

O Ansible configura cron para:

```sh
docker compose -f docker-compose.edge.yml run --rm certbot renew --webroot -w /var/www/certbot --quiet
docker exec cliniccortex-nginx-edge nginx -s reload
```

## Dominios

- Producao: `cliniccortex.com.br`, `www.cliniccortex.com.br`, `app.cliniccortex.com.br`, `wa.cliniccortex.com.br`, `adm.cliniccortex.com.br`.
- Homologacao: `hml-cliniccortex.com.br`, `hml-app.cliniccortex.com.br`, `wa-hml.cliniccortex.com.br`.
