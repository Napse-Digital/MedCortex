-- MED-007 (NAPSE-45) — Outbox de eventos MedCortex → NAF (fundação).
-- Princípio: o NAF nunca lê este banco. O domínio grava o evento aqui, NA MESMA
-- TRANSAÇÃO da mutação; um worker entrega via POST {NAF}/v1/events/ingest com
-- HMAC-SHA256 (header X-Napse-Signature) e marca o status.
-- Envelope: EventoVertical v2 (packages/cortexos-contracts).

create table if not exists outbox_eventos (
  id uuid primary key default gen_random_uuid(),
  -- tenant emissor (no MVP: clinics.id)
  clinic_id uuid not null references clinics(id) on delete cascade,
  -- nome do evento (entidade.acao), redundante ao envelope p/ consulta barata
  event_name text not null,
  -- chave de idempotência do envelope (única ponta a ponta)
  idempotency_key text not null unique,
  -- envelope EventoVertical v2 completo, validado na escrita
  envelope jsonb not null,
  -- ciclo de entrega
  status text not null default 'pendente'
    check (status in ('pendente', 'entregando', 'entregue', 'erro', 'dead')),
  attempts integer not null default 0,
  max_attempts integer not null default 8,
  next_retry_at timestamptz,
  last_error text,
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists outbox_eventos_pendentes_idx
  on outbox_eventos (status, next_retry_at, created_at)
  where status in ('pendente', 'erro');

create index if not exists outbox_eventos_clinic_idx
  on outbox_eventos (clinic_id, created_at);

create trigger outbox_eventos_set_updated_at
  before update on outbox_eventos
  for each row execute function set_updated_at();
