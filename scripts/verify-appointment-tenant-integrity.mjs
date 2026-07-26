import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL is required for the tenant migration test.");
}

const client = new pg.Client({ connectionString: databaseUrl });
const schema = `tenant_integrity_${process.pid}`;
const migration = await readFile(
  new URL(
    "../apps/medcortex-api/sql/migrations/0005_appointments_tenant_integrity.sql",
    import.meta.url
  ),
  "utf8"
);

async function expectForeignKeyViolation(sql, values) {
  await client.query("savepoint expected_foreign_key_violation");
  try {
    await client.query(sql, values);
  } catch (error) {
    await client.query("rollback to savepoint expected_foreign_key_violation");
    await client.query("release savepoint expected_foreign_key_violation");
    assert.equal(error?.code, "23503");
    return;
  }
  await client.query("rollback to savepoint expected_foreign_key_violation");
  await client.query("release savepoint expected_foreign_key_violation");
  assert.fail("Expected PostgreSQL foreign_key_violation (23503).");
}

await client.connect();
try {
  await client.query("begin");
  await client.query(`create schema ${schema}`);
  await client.query(`set local search_path to ${schema}, public`);
  await client.query(`
    create table clinics (
      id uuid primary key
    );
    create table patients (
      id uuid primary key,
      clinic_id uuid not null references clinics(id)
    );
    create table services (
      id uuid primary key,
      clinic_id uuid not null references clinics(id)
    );
    create table clinic_members (
      id uuid primary key,
      clinic_id uuid not null references clinics(id)
    );
    create unique index clinic_members_id_clinic_idx
      on clinic_members (id, clinic_id);
    create table appointments (
      id uuid primary key,
      clinic_id uuid not null references clinics(id),
      patient_id uuid references patients(id) on delete set null,
      service_id uuid references services(id) on delete set null,
      professional_member_id uuid,
      starts_at timestamptz not null
    );
    alter table appointments
      add constraint appointments_professional_same_clinic_fk
      foreign key (professional_member_id, clinic_id)
      references clinic_members (id, clinic_id)
      on delete set null;
  `);

  const clinicA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const clinicB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const patientA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
  const patientB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1";
  const serviceA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
  const serviceB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2";
  const memberA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3";
  const memberB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3";
  const legacyAppointment = "cccccccc-cccc-4ccc-8ccc-ccccccccccc1";
  const validAppointment = "cccccccc-cccc-4ccc-8ccc-ccccccccccc2";

  await client.query(
    "insert into clinics(id) values ($1), ($2)",
    [clinicA, clinicB]
  );
  await client.query(
    "insert into patients(id, clinic_id) values ($1, $2), ($3, $4)",
    [patientA, clinicA, patientB, clinicB]
  );
  await client.query(
    "insert into services(id, clinic_id) values ($1, $2), ($3, $4)",
    [serviceA, clinicA, serviceB, clinicB]
  );
  await client.query(
    "insert into clinic_members(id, clinic_id) values ($1, $2), ($3, $4)",
    [memberA, clinicA, memberB, clinicB]
  );
  await client.query(
    `insert into appointments(
      id, clinic_id, patient_id, service_id, starts_at
    ) values ($1, $2, $3, $4, now())`,
    [legacyAppointment, clinicA, patientB, serviceB]
  );
  await client.query(
    `insert into appointments(
      id, clinic_id, patient_id, service_id, professional_member_id, starts_at
    ) values ($1, $2, $3, $4, $5, now())`,
    [validAppointment, clinicA, patientA, serviceA, memberA]
  );

  await client.query(migration);

  const normalized = await client.query(
    `select clinic_id, patient_id, service_id, professional_member_id
     from appointments where id = $1`,
    [legacyAppointment]
  );
  assert.deepEqual(normalized.rows[0], {
    clinic_id: clinicA,
    patient_id: null,
    service_id: null,
    professional_member_id: null,
  });

  await expectForeignKeyViolation(
    "insert into appointments(id, clinic_id, patient_id, starts_at) values (gen_random_uuid(), $1, $2, now())",
    [clinicA, patientB]
  );
  await expectForeignKeyViolation(
    "insert into appointments(id, clinic_id, service_id, starts_at) values (gen_random_uuid(), $1, $2, now())",
    [clinicA, serviceB]
  );
  await expectForeignKeyViolation(
    "insert into appointments(id, clinic_id, professional_member_id, starts_at) values (gen_random_uuid(), $1, $2, now())",
    [clinicA, memberB]
  );

  await client.query("delete from patients where id = $1", [patientA]);
  await client.query("delete from services where id = $1", [serviceA]);
  await client.query("delete from clinic_members where id = $1", [memberA]);
  const afterDelete = await client.query(
    `select clinic_id, patient_id, service_id, professional_member_id
     from appointments where id = $1`,
    [validAppointment]
  );
  assert.deepEqual(afterDelete.rows[0], {
    clinic_id: clinicA,
    patient_id: null,
    service_id: null,
    professional_member_id: null,
  });

  process.stdout.write(
    "appointment tenant migration: normalization and composite FKs verified\n"
  );
} finally {
  await client.query("rollback").catch(() => undefined);
  await client.end();
}
