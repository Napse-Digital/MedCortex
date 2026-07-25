export const CLINIC_OPERATIONS_PORT = Symbol("CLINIC_OPERATIONS_PORT");

export interface ClinicOperationsPort {
  listClinicsForUser(userId: string): Promise<Array<Record<string, unknown>>>;
  getClinic(clinicId: string): Promise<Record<string, unknown> | null>;
  updateClinic(clinicId: string, patch: Record<string, unknown>): Promise<Record<string, unknown>>;
  createClinicDraft(userId: string, input: { name: string; phone?: string | null; desiredPlan?: string | null }): Promise<Record<string, unknown>>;
  listServices(clinicId: string): Promise<Array<Record<string, unknown>>>;
  createService(clinicId: string, input: Record<string, unknown>): Promise<Record<string, unknown>>;
  updateService(clinicId: string, id: string, input: Record<string, unknown>): Promise<Record<string, unknown>>;
  deleteService(clinicId: string, id: string): Promise<void>;
  listPatients(clinicId: string): Promise<Array<Record<string, unknown>>>;
  createPatient(clinicId: string, input: Record<string, unknown>): Promise<Record<string, unknown>>;
  updatePatient(clinicId: string, id: string, input: Record<string, unknown>): Promise<Record<string, unknown>>;
  deletePatient(clinicId: string, id: string): Promise<void>;
  listAppointments(clinicId: string): Promise<Array<Record<string, unknown>>>;
  createAppointment(clinicId: string, input: Record<string, unknown>): Promise<Record<string, unknown>>;
  updateAppointment(clinicId: string, id: string, input: Record<string, unknown>): Promise<Record<string, unknown>>;
  deleteAppointment(clinicId: string, id: string): Promise<void>;
  listNotifications(clinicId: string): Promise<Array<Record<string, unknown>>>;
}
