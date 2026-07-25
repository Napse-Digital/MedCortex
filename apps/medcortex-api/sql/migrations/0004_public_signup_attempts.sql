create table auth_signup_attempts (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  ip_hash text,
  success boolean not null default false,
  attempted_at timestamptz not null default now()
);

create index auth_signup_attempts_email_recent_idx
  on auth_signup_attempts (lower(email), attempted_at desc);

create index auth_signup_attempts_ip_recent_idx
  on auth_signup_attempts (ip_hash, attempted_at desc)
  where ip_hash is not null;
