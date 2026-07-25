import { getCsrfHeaders } from "@/lib/authApi";
import { getInternalServiceUrl } from "@/lib/internalServiceOrigin";

async function request<T>(path: string, init?: RequestInit) {
  const headers = new Headers(init?.headers);
  headers.set("Content-Type", "application/json");
  if (init?.method && init.method !== "GET") {
    Object.entries(getCsrfHeaders()).forEach(([key, value]) => headers.set(key, value));
  }
  const response = await fetch(getInternalServiceUrl("clinics", path), {
    ...init,
    credentials: "include",
    headers,
  });
  const payload = await response.json().catch(() => ({}));
  const value = payload?.ok === true ? payload.data : payload;
  if (!response.ok || payload?.ok === false) {
    throw new Error(payload?.error?.message || "Nao foi possivel carregar dados da clinica.");
  }
  return value as T;
}

export const listMyClinics = () => request<Array<Record<string, any>>>("");
export const createClinicDraft = (input: Record<string, unknown>) =>
  request<Record<string, any>>("", { method: "POST", body: JSON.stringify(input) });
export const getClinic = (clinicId: string) =>
  request<Record<string, any>>(`/${encodeURIComponent(clinicId)}`);
export const updateClinic = (clinicId: string, input: Record<string, unknown>) =>
  request<Record<string, any>>(`/${encodeURIComponent(clinicId)}`, { method: "PATCH", body: JSON.stringify(input) });
export const listServices = (clinicId: string) =>
  request<Array<Record<string, any>>>(`/${encodeURIComponent(clinicId)}/services`);
export const createService = (clinicId: string, input: Record<string, unknown>) =>
  request<Record<string, any>>(`/${encodeURIComponent(clinicId)}/services`, { method: "POST", body: JSON.stringify(input) });
export const updateService = (clinicId: string, id: string, input: Record<string, unknown>) =>
  request<Record<string, any>>(`/${encodeURIComponent(clinicId)}/services/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(input) });
export const deleteService = (clinicId: string, id: string) =>
  request<{ deleted: true }>(`/${encodeURIComponent(clinicId)}/services/${encodeURIComponent(id)}`, { method: "DELETE" });
export const listPatients = (clinicId: string) =>
  request<Array<Record<string, any>>>(`/${encodeURIComponent(clinicId)}/patients`);
export const createPatient = (clinicId: string, input: Record<string, unknown>) =>
  request<Record<string, any>>(`/${encodeURIComponent(clinicId)}/patients`, { method: "POST", body: JSON.stringify(input) });
export const updatePatient = (clinicId: string, id: string, input: Record<string, unknown>) =>
  request<Record<string, any>>(`/${encodeURIComponent(clinicId)}/patients/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(input) });
export const deletePatient = (clinicId: string, id: string) =>
  request<{ deleted: true }>(`/${encodeURIComponent(clinicId)}/patients/${encodeURIComponent(id)}`, { method: "DELETE" });
export const listAppointments = (clinicId: string) =>
  request<Array<Record<string, any>>>(`/${encodeURIComponent(clinicId)}/appointments`);
export const createAppointment = (clinicId: string, input: Record<string, unknown>) =>
  request<Record<string, any>>(`/${encodeURIComponent(clinicId)}/appointments`, { method: "POST", body: JSON.stringify(input) });
export const updateAppointment = (clinicId: string, id: string, input: Record<string, unknown>) =>
  request<Record<string, any>>(`/${encodeURIComponent(clinicId)}/appointments/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(input) });
export const deleteAppointment = (clinicId: string, id: string) =>
  request<{ deleted: true }>(`/${encodeURIComponent(clinicId)}/appointments/${encodeURIComponent(id)}`, { method: "DELETE" });
export const listNotifications = (clinicId: string) =>
  request<Array<Record<string, any>>>(`/${encodeURIComponent(clinicId)}/notifications`);
