insert into plans (id, name, price_brl, max_doctors, max_secretaries, max_patients)
values
  ('essencial', 'essencial', 397.00, 1, 0, 500),
  ('professional', 'professional', 697.00, 5, 1, -1)
on conflict (id) do update set
  name = excluded.name,
  price_brl = excluded.price_brl,
  max_doctors = excluded.max_doctors,
  max_secretaries = excluded.max_secretaries,
  max_patients = excluded.max_patients;

insert into users (id, email, full_name, status, terms_accepted_at)
values
  ('11111111-1111-4111-8111-111111111111', 'admin.homolog@cliniccortex.local', 'Admin Homolog', 'active', now()),
  ('22222222-2222-4222-8222-222222222222', 'medico.homolog@cliniccortex.local', 'Medica Teste', 'active', now())
on conflict (id) do update set full_name = excluded.full_name, status = excluded.status;

insert into credentials (user_id, password_hash, hash_algorithm, hash_version)
values
  ('11111111-1111-4111-8111-111111111111', '$argon2id$v=19$m=19456,t=2,p=1$w1WMGrMLyNjW0FoTzXUytg$qGuN0MWKpJ2ZUgAzLZ7YWtPRWB6pfFZnJwz55eKyuHI', 'argon2id', 1),
  ('22222222-2222-4222-8222-222222222222', '$argon2id$v=19$m=19456,t=2,p=1$w1WMGrMLyNjW0FoTzXUytg$qGuN0MWKpJ2ZUgAzLZ7YWtPRWB6pfFZnJwz55eKyuHI', 'argon2id', 1)
on conflict (user_id) do update set password_hash = excluded.password_hash;

insert into clinics (
  id, name, slug, phone, city, state, desired_plan, onboarding_step,
  onboarding_completed_at, operation_days, shift_morning_start, shift_morning_end
)
values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'Clinica Homolog',
  'clinica-homolog',
  '+5511999999999',
  'Sao Paulo',
  'SP',
  'professional',
  8,
  now(),
  array['monday','tuesday','wednesday','thursday','friday'],
  '08:00',
  '18:00'
)
on conflict (id) do update set name = excluded.name, desired_plan = excluded.desired_plan;

insert into clinic_members (id, clinic_id, user_id, role, is_admin, area_id, specialties)
values
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 'owner', true, 'clinica_geral', array['Clinica geral']),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '22222222-2222-4222-8222-222222222222', 'doctor', false, 'dermatologia', array['Dermatologia'])
on conflict (clinic_id, user_id) do update set deleted_at = null, role = excluded.role, is_admin = excluded.is_admin;

insert into clinic_entitlements (clinic_id, plan_key, status, max_doctors, max_secretaries, max_patients)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'professional', 'active', 5, 1, -1)
on conflict (clinic_id) do update set plan_key = excluded.plan_key, status = excluded.status;

insert into services (id, clinic_id, name, mode, duration_minutes, price_brl)
values
  ('cccccccc-cccc-4ccc-8ccc-ccccccccccc1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Consulta inicial', 'in_person', 45, 250.00),
  ('cccccccc-cccc-4ccc-8ccc-ccccccccccc2', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Retorno online', 'online', 30, 150.00)
on conflict (id) do update set deleted_at = null, name = excluded.name, price_brl = excluded.price_brl;

insert into patients (id, clinic_id, full_name, phone, birth_date)
values ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Paciente Teste', '+5511988888888', '1990-05-20')
on conflict (id) do update set deleted_at = null, full_name = excluded.full_name;

insert into appointments (id, clinic_id, patient_id, patient_name, service_id, service_name, starts_at, ends_at, status)
values (
  'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  'Paciente Teste',
  'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
  'Consulta inicial',
  now() + interval '1 day',
  now() + interval '1 day 45 minutes',
  'scheduled'
)
on conflict (id) do update set deleted_at = null, status = excluded.status;
