create extension if not exists pgcrypto;

create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  full_name text not null,
  avatar_url text,
  whatsapp_e164 text,
  terms_accepted_at timestamptz,
  status text not null default 'active' check (status in ('active', 'invited', 'disabled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table credentials (
  user_id uuid primary key references users(id) on delete cascade,
  password_hash text not null,
  hash_algorithm text not null default 'argon2id',
  hash_version integer not null default 1,
  password_updated_at timestamptz not null default now()
);

create table clinics (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique,
  phone text,
  address text,
  city text,
  state text,
  desired_plan text not null default 'essencial',
  assistant_area text,
  assistant_specialties text[] not null default '{}',
  assistant_prompt text,
  assistant_personality text,
  ai_personality text,
  ai_custom_message text,
  ai_response_time text,
  ai_greeting text,
  operation_days text[] not null default '{}',
  operation_hours jsonb,
  shift_morning_enabled boolean not null default true,
  shift_morning_start text,
  shift_morning_end text,
  shift_afternoon_enabled boolean not null default false,
  shift_afternoon_start text,
  shift_afternoon_end text,
  appointment_in_person_enabled boolean not null default true,
  appointment_online_enabled boolean not null default false,
  onboarding_step integer not null default 1,
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table clinic_members (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  role text not null check (role in ('owner', 'doctor', 'secretary')),
  is_admin boolean not null default false,
  area_id text,
  specialties text[] not null default '{}',
  license_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (clinic_id, user_id)
);
create index clinic_members_user_active_idx on clinic_members(user_id, clinic_id) where deleted_at is null;

create table sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  token_hash text not null unique,
  csrf_hash text not null,
  user_agent text,
  ip_hash text,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index sessions_user_active_idx on sessions(user_id, expires_at) where revoked_at is null;

create table invitations (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  email text not null,
  full_name text not null,
  access_level text not null,
  token_hash text not null unique,
  invited_by uuid not null references users(id),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create table password_reset_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create table plans (
  id text primary key,
  name text not null unique,
  price_brl numeric(12,2) not null,
  max_doctors integer not null,
  max_secretaries integer not null,
  max_patients integer not null
);

create table services (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  name text not null,
  mode text not null,
  duration_minutes integer not null,
  price_brl numeric(12,2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index services_clinic_active_idx on services(clinic_id, name) where deleted_at is null;

create table patients (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  full_name text not null,
  phone text,
  email text,
  birth_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index patients_clinic_active_idx on patients(clinic_id, full_name) where deleted_at is null;

create table appointments (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  patient_id uuid references patients(id) on delete set null,
  patient_name text,
  service_id uuid references services(id) on delete set null,
  service_name text,
  notes text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  status text not null default 'scheduled',
  appointment_type text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index appointments_clinic_schedule_idx on appointments(clinic_id, starts_at) where deleted_at is null;

create table clinic_notifications (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  kind text not null,
  severity text not null default 'info',
  title text not null,
  message text not null,
  active boolean not null default true,
  dedupe_key text unique,
  metadata jsonb not null default '{}'::jsonb,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table billing_customers (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  provider text not null,
  provider_customer_id text not null,
  external_reference text,
  name text not null,
  holder_name text,
  email text,
  phone text,
  tax_id text not null,
  postal_code text,
  address_number text,
  address_complement text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (clinic_id, provider),
  unique (provider, provider_customer_id)
);

create table subscriptions (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  provider text not null,
  provider_customer_id text,
  provider_subscription_id text,
  provider_checkout_session_id text,
  plan_id text references plans(id),
  desired_plan_key text,
  status text not null,
  billing_type text,
  cycle text,
  amount_brl numeric(12,2),
  next_due_date date,
  current_period_start timestamptz,
  current_period_end timestamptz,
  trial_started_at timestamptz,
  trial_ends_at timestamptz,
  cancelled_at timestamptz,
  cancel_at_cycle_end boolean not null default false,
  cancel_renewal_requested_at timestamptz,
  payment_method_type text,
  card_brand text,
  card_last4 text,
  payment_method_updated_at timestamptz,
  provider_status text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_subscription_id),
  unique (provider, provider_checkout_session_id)
);

create table billing_invoices (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  subscription_id uuid references subscriptions(id) on delete set null,
  provider text not null,
  provider_invoice_id text not null,
  provider_subscription_id text,
  status text not null,
  billing_type text,
  amount_brl numeric(12,2),
  due_date date,
  original_due_date date,
  paid_at timestamptz,
  invoice_url text,
  bank_slip_url text,
  transaction_receipt_url text,
  pix_payload text,
  pix_encoded_image text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_invoice_id)
);

create table billing_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  provider_event_id text not null,
  event_type text not null,
  clinic_id uuid references clinics(id) on delete set null,
  provider_customer_id text,
  provider_subscription_id text,
  provider_invoice_id text,
  external_reference text,
  normalized_status text,
  occurred_at timestamptz not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (provider, provider_event_id)
);

create table clinic_entitlements (
  clinic_id uuid primary key references clinics(id) on delete cascade,
  plan_key text not null,
  subscription_id uuid references subscriptions(id) on delete set null,
  status text not null,
  max_doctors integer not null default 0,
  max_secretaries integer not null default 0,
  max_patients integer not null default 0,
  updated_at timestamptz not null default now()
);

create table whatsapp_connections (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  provider text not null default 'meta_cloud_api',
  operational_status text not null default 'not_connected',
  onboarding_status text not null default 'not_started',
  verification_status text not null default 'unknown',
  webhook_status text not null default 'not_configured',
  business_account_id text,
  waba_id text,
  phone_number_id text,
  display_phone_number text,
  verified_name text,
  onboarding_state text,
  onboarding_started_at timestamptz,
  last_error text,
  last_event_code text,
  last_event_message text,
  last_event_at timestamptz,
  last_webhook_at timestamptz,
  connection_metadata jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index whatsapp_connections_clinic_id_unique on whatsapp_connections(clinic_id) where deleted_at is null;
create unique index whatsapp_connections_phone_number_id_unique on whatsapp_connections(phone_number_id) where deleted_at is null and phone_number_id is not null;

create table whatsapp_connection_credentials (
  id uuid primary key default gen_random_uuid(),
  connection_id uuid not null unique references whatsapp_connections(id) on delete cascade,
  encrypted_access_token text not null,
  granted_scopes text[],
  token_obtained_at timestamptz,
  token_expires_at timestamptz,
  revoked_at timestamptz,
  metadata jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table whatsapp_webhook_events (
  id uuid primary key default gen_random_uuid(),
  connection_id uuid references whatsapp_connections(id) on delete set null,
  clinic_id uuid references clinics(id) on delete set null,
  provider text not null default 'meta_cloud_api',
  provider_object text,
  provider_event_hash text not null unique,
  event_kind text not null,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  processing_status text not null default 'pending',
  processing_attempts integer not null default 0,
  processing_started_at timestamptz,
  processing_worker text,
  last_processing_error text,
  processed_at timestamptz
);

create table whatsapp_messages (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  connection_id uuid not null references whatsapp_connections(id) on delete cascade,
  provider text not null default 'meta_cloud_api',
  provider_message_id text,
  contact_wa_id text,
  from_me boolean not null default false,
  message_type text,
  text_body text,
  provider_message_status text,
  provider_timestamp timestamptz,
  conversation_category text,
  pricing_payload jsonb,
  error_code text,
  error_message text,
  raw_json jsonb,
  received_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (connection_id, provider_message_id)
);

create table whatsapp_conversation_jobs (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  connection_id uuid not null references whatsapp_connections(id) on delete cascade,
  source_message_id uuid not null references whatsapp_messages(id) on delete cascade,
  contact_wa_id text not null,
  job_kind text not null default 'generate_reply',
  status text not null default 'pending',
  attempt_count integer not null default 0,
  locked_at timestamptz,
  locked_by text,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  cancelled_at timestamptz,
  unique(source_message_id, job_kind)
);

create table whatsapp_agent_runs (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references whatsapp_conversation_jobs(id) on delete cascade,
  attempt_number integer not null,
  clinic_id uuid not null references clinics(id) on delete cascade,
  connection_id uuid not null references whatsapp_connections(id) on delete cascade,
  source_message_id uuid not null references whatsapp_messages(id) on delete cascade,
  contact_wa_id text not null,
  decision text not null,
  model_provider text,
  model_name text,
  prompt_snapshot text,
  history_snapshot jsonb,
  request_payload jsonb,
  response_payload jsonb,
  reply_text text,
  handoff_reason text,
  error_message text,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  unique(job_id, attempt_number)
);

alter table whatsapp_messages
  add column reply_to_message_id uuid references whatsapp_messages(id) on delete set null,
  add column origin_job_id uuid references whatsapp_conversation_jobs(id) on delete set null,
  add column agent_run_id uuid references whatsapp_agent_runs(id) on delete set null,
  add column send_state text;
create unique index whatsapp_messages_origin_job_unique on whatsapp_messages(origin_job_id) where origin_job_id is not null;
create index whatsapp_messages_history_idx on whatsapp_messages(clinic_id, connection_id, contact_wa_id, received_at desc);

create table whatsapp_message_status_events (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  connection_id uuid not null references whatsapp_connections(id) on delete cascade,
  provider text not null,
  provider_message_id text not null,
  status text not null,
  conversation_category text,
  pricing_payload jsonb,
  error_code text,
  error_message text,
  raw_json jsonb,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create trigger users_updated before update on users for each row execute function set_updated_at();
create trigger clinics_updated before update on clinics for each row execute function set_updated_at();
create trigger members_updated before update on clinic_members for each row execute function set_updated_at();
create trigger services_updated before update on services for each row execute function set_updated_at();
create trigger patients_updated before update on patients for each row execute function set_updated_at();
create trigger appointments_updated before update on appointments for each row execute function set_updated_at();
create trigger notifications_updated before update on clinic_notifications for each row execute function set_updated_at();
create trigger billing_customers_updated before update on billing_customers for each row execute function set_updated_at();
create trigger subscriptions_updated before update on subscriptions for each row execute function set_updated_at();
create trigger invoices_updated before update on billing_invoices for each row execute function set_updated_at();
create trigger connections_updated before update on whatsapp_connections for each row execute function set_updated_at();
create trigger credentials_updated before update on whatsapp_connection_credentials for each row execute function set_updated_at();
create trigger messages_updated before update on whatsapp_messages for each row execute function set_updated_at();
create trigger conversation_jobs_updated before update on whatsapp_conversation_jobs for each row execute function set_updated_at();
