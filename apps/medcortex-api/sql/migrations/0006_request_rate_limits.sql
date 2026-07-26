-- MedCortex v1 / OpenSpec 1.3
-- Buckets fixos e atômicos para rate limiting. bucket_key é sempre HMAC:
-- e-mail, user id, token e IP nunca são persistidos em claro.

create table request_rate_limit_buckets (
  bucket_key text not null,
  window_started_at timestamptz not null,
  request_count integer not null default 1 check (request_count > 0),
  expires_at timestamptz not null,
  primary key (bucket_key, window_started_at)
);

create index request_rate_limit_buckets_expiry_idx
  on request_rate_limit_buckets (expires_at);
