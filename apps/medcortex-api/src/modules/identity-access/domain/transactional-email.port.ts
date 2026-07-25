export const TRANSACTIONAL_EMAIL_PORT = Symbol("TRANSACTIONAL_EMAIL_PORT");

export interface TransactionalEmailPort {
  sendInvitation(input: {
    to: string;
    token: string;
    clinicId: string;
  }): Promise<void>;
  sendPasswordReset(input: { to: string; token: string }): Promise<void>;
}
