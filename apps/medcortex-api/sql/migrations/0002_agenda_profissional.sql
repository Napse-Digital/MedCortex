-- MED-003 (NAPSE-41) — Profissional na agenda.
-- Gap herdado do baseline: appointments não tinha vínculo com profissional.
-- Profissional no MVP = clinic_members com role 'doctor' (sem tabela nova).
-- Coluna nullable nesta fase (base preparada); a obrigatoriedade na criação de
-- agendamento é aplicada na camada de aplicação quando a UI da Agenda for ajustada.

-- Permite FK composta garantindo que o profissional pertence à MESMA clínica.
create unique index if not exists clinic_members_id_clinic_idx
  on clinic_members (id, clinic_id);

alter table appointments
  add column if not exists professional_member_id uuid;

alter table appointments
  add constraint appointments_professional_same_clinic_fk
  foreign key (professional_member_id, clinic_id)
  references clinic_members (id, clinic_id)
  on delete set null;

create index if not exists appointments_professional_schedule_idx
  on appointments (clinic_id, professional_member_id, starts_at)
  where deleted_at is null;
