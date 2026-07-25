export const IDENTITY_ACCESS_PORT = Symbol("IDENTITY_ACCESS_PORT");

export type TeamAccessLevel = "owner" | "doctor_admin" | "doctor" | "secretary";
export type ClinicViewerMembership = {
  role: string;
  is_admin: boolean | null;
};
export type AuthenticatedUser = {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
};
export type AuthSession = {
  user: AuthenticatedUser;
  memberships: Array<{
    clinicId: string;
    role: string;
    isAdmin: boolean;
  }>;
  expiresAt: string;
};
export type IssuedSession = AuthSession & {
  token: string;
  csrfToken: string;
};
export type CreateTeamMemberInput = {
  fullName: string;
  email: string;
  accessLevel: Exclude<TeamAccessLevel, "owner">;
  areaId: string | null;
  specialties: string[];
  licenseCode: string | null;
};
export type UpdateTeamMemberInput = {
  fullName: string;
  accessLevel?: TeamAccessLevel;
  areaId: string | null;
  specialties: string[];
  licenseCode: string | null;
};

export interface IdentityAccessPort {
  authenticateAccessToken(sessionToken: string): Promise<AuthenticatedUser>;
  getSession(sessionToken: string): Promise<AuthSession | null>;
  login(email: string, password: string, userAgent?: string, ip?: string): Promise<IssuedSession>;
  logout(sessionToken: string): Promise<void>;
  signup(input: {
    email: string;
    password: string;
    fullName: string;
    whatsappE164?: string | null;
    termsAcceptedAt: string;
  }, userAgent?: string, ip?: string): Promise<IssuedSession>;
  bootstrapAdmin(input: {
    bootstrapToken: string;
    email: string;
    password: string;
    fullName: string;
    clinicName: string;
    termsAcceptedAt?: string | null;
  }): Promise<IssuedSession>;
  requestPasswordReset(email: string): Promise<{ token?: string }>;
  resetPassword(token: string, password: string): Promise<void>;
  acceptInvitation(token: string, password: string): Promise<void>;
  revokeSession(sessionId: string, requestingUserId: string): Promise<void>;
  verifyCsrf(sessionToken: string, csrfToken: string): Promise<void>;
  ensureClinicAccess(userId: string, clinicId: string): Promise<ClinicViewerMembership>;
  ensureClinicOwnerAccess(userId: string, clinicId: string): Promise<ClinicViewerMembership>;
  ensureClinicPlanAccess(userId: string, clinicId: string): Promise<ClinicViewerMembership>;
  listClinicMembers(clinicId: string, viewerUserId: string): Promise<unknown>;
  createClinicMember(
    clinicId: string,
    viewerUserId: string,
    input: CreateTeamMemberInput
  ): Promise<unknown>;
  updateClinicMember(
    clinicId: string,
    membershipId: string,
    viewerUserId: string,
    input: UpdateTeamMemberInput
  ): Promise<unknown>;
  listAvailablePlans(clinicId: string, viewerUserId: string): Promise<unknown>;
  updateClinicPlan(clinicId: string, viewerUserId: string, planId: string): Promise<unknown>;
}
