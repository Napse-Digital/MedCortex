-- MedCortex v1 / OpenSpec 1.1
-- Garante que todos os recursos vinculados ao agendamento pertencem à mesma
-- clínica. Referências legadas cruzadas são desacopladas sem apagar o
-- agendamento nem alterar appointments.clinic_id.

create unique index if not exists patients_id_clinic_idx
  on patients (id, clinic_id);

create unique index if not exists services_id_clinic_idx
  on services (id, clinic_id);

create unique index if not exists clinic_members_id_clinic_idx
  on clinic_members (id, clinic_id);

alter table appointments
  drop constraint if exists appointments_patient_id_fkey,
  drop constraint if exists appointments_service_id_fkey,
  drop constraint if exists appointments_professional_same_clinic_fk;

update appointments as appointment
set patient_id = null
where appointment.patient_id is not null
  and not exists (
    select 1
    from patients as patient
    where patient.id = appointment.patient_id
      and patient.clinic_id = appointment.clinic_id
  );

update appointments as appointment
set service_id = null
where appointment.service_id is not null
  and not exists (
    select 1
    from services as service
    where service.id = appointment.service_id
      and service.clinic_id = appointment.clinic_id
  );

update appointments as appointment
set professional_member_id = null
where appointment.professional_member_id is not null
  and not exists (
    select 1
    from clinic_members as member
    where member.id = appointment.professional_member_id
      and member.clinic_id = appointment.clinic_id
  );

alter table appointments
  add constraint appointments_patient_same_clinic_fk
    foreign key (patient_id, clinic_id)
    references patients (id, clinic_id)
    on delete set null (patient_id)
    not valid,
  add constraint appointments_service_same_clinic_fk
    foreign key (service_id, clinic_id)
    references services (id, clinic_id)
    on delete set null (service_id)
    not valid,
  add constraint appointments_professional_same_clinic_fk
    foreign key (professional_member_id, clinic_id)
    references clinic_members (id, clinic_id)
    on delete set null (professional_member_id)
    not valid;

alter table appointments
  validate constraint appointments_patient_same_clinic_fk,
  validate constraint appointments_service_same_clinic_fk,
  validate constraint appointments_professional_same_clinic_fk;
