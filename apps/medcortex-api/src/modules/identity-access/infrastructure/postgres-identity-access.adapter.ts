import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { Inject, Injectable, Logger } from "@nestjs/common";
import argon2 from "argon2";
import { config } from "../../../config.js";
import { HttpError } from "../../../errors.js";
import { PostgresDatabase } from "../../persistence/postgres/postgres.database.js";
import type {
  AuthSession,
  CreateTeamMemberInput,
  IdentityAccessPort,
  IssuedSession,
  TeamAccessLevel,
  UpdateTeamMemberInput,
} from "../domain/identity-access.port.js";
import {
  TRANSACTIONAL_EMAIL_PORT,
  type TransactionalEmailPort,
} from "../domain/transactional-email.port.js";

type UserRow = {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  status: string;
};
type MemberRow = {
  id: string;
  clinic_id: string;
  user_id: string;
  role: string;
  is_admin: boolean;
  area_id: string | null;
  specialties: string[];
  license_code: string | null;
  created_at: string;
  full_name: string;
  email: string;
  avatar_url: string | null;
  status: string;
};
type CountRow = {
  count: number | string;
};

function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

function hashToken(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function randomToken() {
  return randomBytes(32).toString("base64url");
}

function safeMatches(left: string, right: string) {
  const a = Buffer.from(hashToken(left));
  const b = Buffer.from(hashToken(right));
  return timingSafeEqual(a, b);
}

function matchesHash(value: string, expectedHash: string) {
  const actual = Buffer.from(hashToken(value));
  const expected = Buffer.from(expectedHash);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function accessLevel(row: Pick<MemberRow, "role" | "is_admin">): TeamAccessLevel {
  if (row.role === "owner") return "owner";
  if (row.role === "secretary") return "secretary";
  return row.is_admin ? "doctor_admin" : "doctor";
}

function memberKind(level: TeamAccessLevel) {
  return level === "secretary" ? "secretary" : "doctor";
}

function readCount(row: CountRow | undefined) {
  return Number(row?.count || 0);
}

function isPostgresUniqueViolation(error: unknown) {
  return Boolean(
    error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code?: string }).code === "23505"
  );
}

@Injectable()
export class PostgresIdentityAccessAdapter implements IdentityAccessPort {
  private readonly logger = new Logger(PostgresIdentityAccessAdapter.name);

  constructor(
    private readonly db: PostgresDatabase,
    @Inject(TRANSACTIONAL_EMAIL_PORT)
    private readonly email: TransactionalEmailPort
  ) {}

  private toUser(row: UserRow) {
    return {
      id: row.id,
      email: row.email,
      fullName: row.full_name,
      avatarUrl: row.avatar_url,
    };
  }

  private async issueSession(userId: string, userAgent?: string, ip?: string) {
    const token = randomToken();
    const csrfToken = randomToken();
    const expiresAt = new Date(Date.now() + config.sessionTtlHours * 60 * 60 * 1000);
    await this.db.query(
      `insert into sessions(user_id, token_hash, csrf_hash, user_agent, ip_hash, expires_at)
       values ($1, $2, $3, $4, $5, $6)`,
      [userId, hashToken(token), hashToken(csrfToken), userAgent || null, ip ? hashToken(ip) : null, expiresAt]
    );
    const session = await this.getSession(token);
    if (!session) throw new HttpError(500, "Nao foi possivel criar a sessao.");
    return { ...session, token, csrfToken };
  }

  async getSession(sessionToken: string): Promise<AuthSession | null> {
    const result = await this.db.query<UserRow & { expires_at: string }>(
      `select u.id, u.email, u.full_name, u.avatar_url, u.status, s.expires_at
       from sessions s join users u on u.id = s.user_id
       where s.token_hash = $1 and s.revoked_at is null and s.expires_at > now()
         and u.status <> 'disabled' limit 1`,
      [hashToken(sessionToken)]
    );
    const row = result.rows[0];
    if (!row) return null;
    const memberships = await this.db.query<{
      clinic_id: string;
      role: string;
      is_admin: boolean;
    }>(
      "select clinic_id, role, is_admin from clinic_members where user_id = $1 and deleted_at is null order by created_at",
      [row.id]
    );
    return {
      user: this.toUser(row),
      memberships: memberships.rows.map(item => ({
        clinicId: item.clinic_id,
        role: item.role,
        isAdmin: item.is_admin,
      })),
      expiresAt: row.expires_at,
    };
  }

  async authenticateAccessToken(sessionToken: string) {
    const session = await this.getSession(sessionToken);
    if (!session) throw new HttpError(401, "Sua sessao expirou. Faca login novamente.");
    return session.user;
  }

  async login(email: string, password: string, userAgent?: string, ip?: string) {
    const result = await this.db.query<UserRow & { password_hash: string }>(
      `select u.id, u.email, u.full_name, u.avatar_url, u.status, c.password_hash
       from users u join credentials c on c.user_id = u.id
       where lower(u.email) = $1 and u.status = 'active' limit 1`,
      [normalizeEmail(email)]
    );
    const user = result.rows[0];
    if (!user || !(await argon2.verify(user.password_hash, password))) {
      throw new HttpError(401, "E-mail ou senha incorretos.");
    }
    return this.issueSession(user.id, userAgent, ip);
  }

  async logout(sessionToken: string) {
    await this.db.query(
      "update sessions set revoked_at = now() where token_hash = $1 and revoked_at is null",
      [hashToken(sessionToken)]
    );
  }

  private async assertPublicSignupAllowed(email: string, ip?: string) {
    if (!config.publicSignupEnabled) {
      throw new HttpError(403, "Cadastro publico indisponivel no momento.", {
        errorCode: "public_signup_disabled",
      });
    }

    const emailAttempts = await this.db.query<CountRow>(
      `select count(*)::int as count
       from auth_signup_attempts
       where lower(email) = lower($1)
         and attempted_at > now() - interval '1 hour'`,
      [email]
    );

    if (readCount(emailAttempts.rows[0]) >= config.publicSignupEmailHourlyLimit) {
      throw new HttpError(
        429,
        "Muitas tentativas de cadastro para este e-mail. Tente novamente mais tarde.",
        { errorCode: "public_signup_email_rate_limited" }
      );
    }

    if (!ip) return;

    const ipAttempts = await this.db.query<CountRow>(
      `select count(*)::int as count
       from auth_signup_attempts
       where ip_hash = $1
         and attempted_at > now() - interval '1 hour'`,
      [hashToken(ip)]
    );

    if (readCount(ipAttempts.rows[0]) >= config.publicSignupIpHourlyLimit) {
      throw new HttpError(
        429,
        "Muitas tentativas de cadastro neste acesso. Tente novamente mais tarde.",
        { errorCode: "public_signup_ip_rate_limited" }
      );
    }
  }

  private async recordPublicSignupAttempt(email: string, ip?: string) {
    const result = await this.db.query<{ id: string }>(
      `insert into auth_signup_attempts(email, ip_hash)
       values ($1, $2)
       returning id`,
      [email, ip ? hashToken(ip) : null]
    );

    return result.rows[0]?.id || null;
  }

  private async markPublicSignupAttemptSuccess(attemptId: string | null) {
    if (!attemptId) return;

    await this.db.query(
      "update auth_signup_attempts set success = true where id = $1",
      [attemptId]
    );
  }

  async signup(
    input: {
      email: string;
      password: string;
      fullName: string;
      whatsappE164?: string | null;
      termsAcceptedAt: string;
    },
    userAgent?: string,
    ip?: string
  ): Promise<IssuedSession> {
    const email = normalizeEmail(input.email);

    await this.assertPublicSignupAllowed(email, ip);
    const attemptId = await this.recordPublicSignupAttempt(email, ip);
    const passwordHash = await argon2.hash(input.password, {
      type: argon2.argon2id,
    });
    const userId = randomUUID();

    try {
      await this.db.transaction(async client => {
        await client.query(
          `insert into users(id, email, full_name, whatsapp_e164, terms_accepted_at, status)
           values ($1, $2, $3, $4, $5, 'active')`,
          [
            userId,
            email,
            input.fullName.trim(),
            input.whatsappE164?.trim() || null,
            input.termsAcceptedAt,
          ]
        );
        await client.query(
          "insert into credentials(user_id, password_hash) values ($1, $2)",
          [userId, passwordHash]
        );
      });
    } catch (error) {
      if (isPostgresUniqueViolation(error)) {
        throw new HttpError(409, "Este e-mail ja possui uma conta.", {
          errorCode: "email_already_registered",
        });
      }

      throw error;
    }

    await this.markPublicSignupAttemptSuccess(attemptId);
    return this.issueSession(userId, userAgent, ip);
  }

  async bootstrapAdmin(input: {
    bootstrapToken: string;
    email: string;
    password: string;
    fullName: string;
    clinicName: string;
    termsAcceptedAt?: string | null;
  }): Promise<IssuedSession> {
    if (!config.authBootstrapToken || !safeMatches(input.bootstrapToken, config.authBootstrapToken)) {
      throw new HttpError(403, "Token de configuracao inicial invalido.");
    }
    const existing = await this.db.query("select 1 from users limit 1");
    if (existing.rowCount) throw new HttpError(409, "Configuracao inicial ja concluida.");
    const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
    const formattedUserId = randomUUID();
    const formattedClinicId = randomUUID();
    await this.db.transaction(async client => {
      await client.query(
        `insert into users(id,email,full_name,terms_accepted_at) values ($1,$2,$3,$4)`,
        [formattedUserId, normalizeEmail(input.email), input.fullName.trim(), input.termsAcceptedAt || null]
      );
      await client.query("insert into credentials(user_id,password_hash) values ($1,$2)", [
        formattedUserId,
        passwordHash,
      ]);
      await client.query("insert into clinics(id,name) values ($1,$2)", [
        formattedClinicId,
        input.clinicName.trim(),
      ]);
      await client.query(
        "insert into clinic_members(clinic_id,user_id,role,is_admin) values ($1,$2,'owner',true)",
        [formattedClinicId, formattedUserId]
      );
    });
    return this.issueSession(formattedUserId);
  }

  async verifyCsrf(sessionToken: string, csrfToken: string) {
    const result = await this.db.query<{ csrf_hash: string }>(
      "select csrf_hash from sessions where token_hash = $1 and revoked_at is null and expires_at > now()",
      [hashToken(sessionToken)]
    );
    if (!result.rows[0] || !matchesHash(csrfToken, result.rows[0].csrf_hash)) {
      throw new HttpError(403, "Validacao CSRF invalida.");
    }
  }

  async requestPasswordReset(email: string) {
    const user = await this.db.query<{ id: string }>(
      "select id from users where lower(email) = $1 and status <> 'disabled' limit 1",
      [normalizeEmail(email)]
    );
    if (!user.rows[0]) return {};
    const token = randomToken();
    await this.db.query(
      "insert into password_reset_tokens(user_id, token_hash, expires_at) values ($1,$2,now() + interval '1 hour')",
      [user.rows[0].id, hashToken(token)]
    );
    try {
      await this.email.sendPasswordReset({ to: normalizeEmail(email), token });
    } catch {
      this.logger.error("Password reset email delivery failed.");
      if (config.appEnvironment === "local") {
        throw new HttpError(503, "Nao foi possivel enviar a redefinicao.");
      }
    }
    return config.appEnvironment === "local" ? { token } : {};
  }

  async resetPassword(token: string, password: string) {
    const row = await this.db.query<{ id: string; user_id: string }>(
      `select id, user_id from password_reset_tokens
       where token_hash = $1 and consumed_at is null and expires_at > now() limit 1`,
      [hashToken(token)]
    );
    if (!row.rows[0]) throw new HttpError(400, "Token de redefinicao invalido ou expirado.");
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    await this.db.transaction(async client => {
      await client.query(
        "update credentials set password_hash = $1, password_updated_at = now() where user_id = $2",
        [passwordHash, row.rows[0].user_id]
      );
      await client.query("update password_reset_tokens set consumed_at = now() where id = $1", [
        row.rows[0].id,
      ]);
      await client.query("update sessions set revoked_at = now() where user_id = $1 and revoked_at is null", [
        row.rows[0].user_id,
      ]);
    });
  }

  async acceptInvitation(token: string, password: string) {
    const invitation = await this.db.query<{ id: string; email: string }>(
      "select id,email from invitations where token_hash = $1 and consumed_at is null and expires_at > now() limit 1",
      [hashToken(token)]
    );
    if (!invitation.rows[0]) throw new HttpError(400, "Convite invalido ou expirado.");
    const user = await this.db.query<{ id: string }>("select id from users where email = $1", [
      invitation.rows[0].email,
    ]);
    if (!user.rows[0]) throw new HttpError(404, "Usuario convidado nao encontrado.");
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    await this.db.transaction(async client => {
      await client.query(
        `insert into credentials(user_id,password_hash) values ($1,$2)
         on conflict (user_id) do update set password_hash = excluded.password_hash, password_updated_at = now()`,
        [user.rows[0].id, passwordHash]
      );
      await client.query("update users set status = 'active' where id = $1", [user.rows[0].id]);
      await client.query("update invitations set consumed_at = now() where id = $1", [
        invitation.rows[0].id,
      ]);
    });
  }

  async revokeSession(sessionId: string, requestingUserId: string) {
    await this.db.query(
      "update sessions set revoked_at = now() where id = $1 and user_id = $2 and revoked_at is null",
      [sessionId, requestingUserId]
    );
  }

  async ensureClinicAccess(userId: string, clinicId: string) {
    const result = await this.db.query<{ role: string; is_admin: boolean }>(
      "select role,is_admin from clinic_members where user_id = $1 and clinic_id = $2 and deleted_at is null limit 1",
      [userId, clinicId]
    );
    if (!result.rows[0]) throw new HttpError(403, "Voce nao tem acesso a esta clinica.");
    return result.rows[0];
  }

  async ensureClinicOwnerAccess(userId: string, clinicId: string) {
    const membership = await this.ensureClinicAccess(userId, clinicId);
    if (membership.role !== "owner") {
      throw new HttpError(403, "Somente o admin da clinica pode gerenciar usuarios.");
    }
    return membership;
  }

  async ensureClinicPlanAccess(userId: string, clinicId: string) {
    const membership = await this.ensureClinicAccess(userId, clinicId);
    if (membership.role !== "owner" && !membership.is_admin) {
      throw new HttpError(403, "Somente o admin da clinica pode alterar o plano.");
    }
    return membership;
  }

  private serializeMember(row: MemberRow) {
    const level = accessLevel(row);
    return {
      id: row.id,
      userId: row.user_id,
      fullName: row.full_name,
      email: row.email,
      avatarUrl: row.avatar_url,
      accessLevel: level,
      memberKind: memberKind(level),
      areaId: row.area_id,
      specialties: row.specialties || [],
      licenseCode: row.license_code,
      accountStatus: row.status === "active" ? "active" : "pending",
      createdAt: row.created_at,
      isAdmin: row.is_admin,
      isOwner: row.role === "owner",
    };
  }

  private async members(clinicId: string) {
    return this.db.query<MemberRow>(
      `select m.*, u.full_name, u.email, u.avatar_url, u.status
       from clinic_members m join users u on u.id = m.user_id
       where m.clinic_id = $1 and m.deleted_at is null order by m.created_at`,
      [clinicId]
    );
  }

  async listClinicMembers(clinicId: string, viewerUserId: string) {
    const viewer = await this.ensureClinicAccess(viewerUserId, clinicId);
    const members = (await this.members(clinicId)).rows.map(row => this.serializeMember(row));
    const entitlement = await this.db.query<{
      plan_key: string;
      max_doctors: number;
      max_secretaries: number;
    }>("select plan_key,max_doctors,max_secretaries from clinic_entitlements where clinic_id = $1", [clinicId]);
    const plan = entitlement.rows[0] || { plan_key: "professional", max_doctors: 5, max_secretaries: 1 };
    const usedDoctors = members.filter(member => member.memberKind === "doctor").length;
    const usedSecretaries = members.filter(member => member.memberKind === "secretary").length;
    return {
      permissions: { isOwner: viewer.role === "owner", canManage: viewer.role === "owner" },
      plan: {
        name: plan.plan_key,
        maxDoctors: plan.max_doctors,
        maxSecretaries: plan.max_secretaries,
        usedDoctors,
        usedSecretaries,
        remainingDoctors: plan.max_doctors < 0 ? -1 : Math.max(0, plan.max_doctors - usedDoctors),
        remainingSecretaries: plan.max_secretaries < 0 ? -1 : Math.max(0, plan.max_secretaries - usedSecretaries),
      },
      members,
    };
  }

  async createClinicMember(clinicId: string, viewerUserId: string, input: CreateTeamMemberInput) {
    await this.ensureClinicOwnerAccess(viewerUserId, clinicId);
    const token = randomToken();
    const email = normalizeEmail(input.email);
    const role = input.accessLevel === "secretary" ? "secretary" : "doctor";
    const user = await this.db.transaction(async client => {
      const inserted = await client.query<{ id: string }>(
        `insert into users(email,full_name,status) values ($1,$2,'invited')
         on conflict (email) do update set full_name = excluded.full_name returning id`,
        [email, input.fullName.trim()]
      );
      const userId = inserted.rows[0].id;
      await client.query(
        `insert into clinic_members(clinic_id,user_id,role,is_admin,area_id,specialties,license_code)
         values ($1,$2,$3,false,$4,$5,$6)
         on conflict (clinic_id,user_id) do update set deleted_at=null, role=excluded.role,
           area_id=excluded.area_id, specialties=excluded.specialties, license_code=excluded.license_code`,
        [clinicId, userId, role, input.areaId, input.specialties, input.licenseCode]
      );
      await client.query(
        "insert into invitations(clinic_id,email,full_name,access_level,token_hash,invited_by,expires_at) values ($1,$2,$3,$4,$5,$6,now() + interval '72 hours')",
        [clinicId, email, input.fullName.trim(), input.accessLevel, hashToken(token), viewerUserId]
      );
      return userId;
    });
    const row = (await this.members(clinicId)).rows.find(member => member.user_id === user);
    if (!row) throw new HttpError(500, "Nao foi possivel criar membro.");
    await this.email.sendInvitation({ to: email, token, clinicId });
    return { ...this.serializeMember(row), invitationToken: config.appEnvironment === "local" ? token : undefined };
  }

  async updateClinicMember(clinicId: string, memberId: string, viewerUserId: string, input: UpdateTeamMemberInput) {
    await this.ensureClinicOwnerAccess(viewerUserId, clinicId);
    const current = (await this.members(clinicId)).rows.find(member => member.id === memberId);
    if (!current) throw new HttpError(404, "Membro da clinica nao encontrado.");
    const next = current.role === "owner" ? "owner" : input.accessLevel || accessLevel(current);
    const role = next === "secretary" ? "secretary" : next === "owner" ? "owner" : "doctor";
    const isAdmin = next === "owner" || next === "doctor_admin";
    await this.db.transaction(async client => {
      await client.query("update users set full_name = $1 where id = $2", [input.fullName.trim(), current.user_id]);
      await client.query(
        "update clinic_members set role=$1,is_admin=$2,area_id=$3,specialties=$4,license_code=$5 where id=$6 and clinic_id=$7",
        [role, isAdmin, input.areaId, input.specialties, input.licenseCode, memberId, clinicId]
      );
    });
    const updated = (await this.members(clinicId)).rows.find(member => member.id === memberId);
    if (!updated) throw new HttpError(404, "Membro da clinica nao encontrado.");
    return this.serializeMember(updated);
  }

  async listAvailablePlans(clinicId: string, viewerUserId: string) {
    await this.ensureClinicAccess(viewerUserId, clinicId);
    const clinic = await this.db.query<{ desired_plan: string }>("select desired_plan from clinics where id=$1", [clinicId]);
    const plans = await this.db.query("select * from plans order by price_brl");
    return { currentPlanName: clinic.rows[0]?.desired_plan || null, plans: plans.rows };
  }

  async updateClinicPlan(clinicId: string, viewerUserId: string, planId: string) {
    await this.ensureClinicPlanAccess(viewerUserId, clinicId);
    const plan = await this.db.query<{ id: string; name: string }>(
      "select * from plans where id=$1 or lower(name)=lower($1) limit 1",
      [planId]
    );
    if (!plan.rows[0]) throw new HttpError(404, "O plano selecionado nao foi encontrado.");
    await this.db.query("update clinics set desired_plan=$1 where id=$2", [plan.rows[0].name, clinicId]);
    return { currentPlanName: plan.rows[0].name, plan: plan.rows[0] };
  }
}
