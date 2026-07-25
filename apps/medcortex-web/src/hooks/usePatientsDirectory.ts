import {
  keepPreviousData,
  queryOptions,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { ensureClinicIdForViewer, entryGateQueryOptions } from "@/hooks/useAppEntryGate";
import { getClinic, listAppointments, listPatients } from "@/lib/clinicOperationsApi";
import { useEffect, useMemo, useState } from "react";

export type PatientStatus = "ativo" | "inativo" | "novo";
export type PatientsFilter = "all" | "active" | "new";

type ClinicRow = {
  id: string;
  name: string | null;
};

type PatientRow = {
  id: string;
  full_name: string | null;
  phone?: string | null;
  created_at?: string | null;
};

type AppointmentRow = {
  patient_id: string | null;
  starts_at: string;
};

type PatientsDirectoryQueryData = {
  rows: PatientsDirectoryItem[];
  total: number;
  supportsStatus: boolean;
};

export type PatientsDirectoryItem = {
  id: string;
  name: string;
  phone: string | null;
  createdAt: string | null;
  status: PatientStatus;
  lastConsultationAt: string | null;
};

export type PatientsKpis = {
  totalPatients: number;
  newPatients30d: number;
  growthPct30d: number | null;
};

function startOfDay(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function addDays(date: Date, days: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function toIso(date: Date) {
  return date.toISOString();
}

function safeNumber(v: unknown) {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}

function useDebouncedValue<T>(value: T, delayMs: number) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);

  return debounced;
}

async function loadLastConsultations({
  clinicId,
  patientIds,
}: {
  clinicId: string;
  patientIds: string[];
}) {
  if (patientIds.length === 0) return new Map<string, string>();

  const allowed = new Set(patientIds);
  const rows = ((await listAppointments(clinicId)) as AppointmentRow[])
    .filter((row) => row.patient_id && allowed.has(row.patient_id))
    .sort((left, right) => right.starts_at.localeCompare(left.starts_at));
  const map = new Map<string, string>();
  for (const row of rows) {
    const pid = String(row.patient_id || "").trim();
    if (!pid || map.has(pid) || !row.starts_at) continue;
    map.set(pid, String(row.starts_at));
    if (map.size >= patientIds.length) break;
  }
  return map;
}

function deriveStatus(row: PatientRow, newCutoffIso: string): PatientStatus {
  const createdAt = row.created_at == null ? "" : String(row.created_at).trim();
  if (createdAt && createdAt >= newCutoffIso) return "novo";
  return "ativo";
}

function friendlyPatientsKpiError(error: unknown) {
  if (error instanceof Error && error.message) return error.message;
  return "Não foi possível carregar os indicadores agora. Tente novamente.";
}

function friendlyPatientsListError(error: unknown) {
  if (error instanceof Error && error.message) return error.message;
  return "Não foi possível carregar seus pacientes agora. Tente novamente.";
}

async function fetchPatientsClinic(clinicId: string): Promise<ClinicRow | null> {
  try {
    return (await getClinic(clinicId)) as ClinicRow;
  } catch (error) {
    if (import.meta.env.DEV) console.warn("[usePatientsDirectory] clinic load unexpected:", error);
    return null;
  }
}

async function fetchPatientsKpis(clinicId: string): Promise<PatientsKpis> {
  try {
    const today = startOfDay(new Date());
    const start30 = addDays(today, -30);
    const start60 = addDays(today, -60);

    const rows = (await listPatients(clinicId)) as PatientRow[];
    const totalPatients = rows.length;
    const newPatients30d = rows.filter((row) => String(row.created_at || "") >= toIso(start30)).length;
    const prevPatients30d = rows.filter((row) => {
      const createdAt = String(row.created_at || "");
      return createdAt >= toIso(start60) && createdAt < toIso(start30);
    }).length;

    return {
      totalPatients,
      newPatients30d,
      growthPct30d: prevPatients30d > 0 ? (newPatients30d - prevPatients30d) / prevPatients30d : null,
    };
  } catch (error) {
    throw new Error(friendlyPatientsKpiError(error));
  }
}

async function fetchPatientsDirectory({
  clinicId,
  search,
  filter,
  page,
  pageSize,
}: {
  clinicId: string;
  search: string;
  filter: PatientsFilter;
  page: number;
  pageSize: number;
}): Promise<PatientsDirectoryQueryData> {
  const newCutoffIso = toIso(addDays(startOfDay(new Date()), -30));

  try {
    const from = Math.max(0, (page - 1) * pageSize);
    const term = String(search || "").trim().toLocaleLowerCase("pt-BR");
    const filtered = ((await listPatients(clinicId)) as PatientRow[])
      .filter((row) => {
        const haystack = `${row.full_name || ""} ${row.phone || ""}`.toLocaleLowerCase("pt-BR");
        if (term && !haystack.includes(term)) return false;
        const isNew = String(row.created_at || "") >= newCutoffIso;
        return filter === "new" ? isNew : filter === "active" ? !isNew : true;
      })
      .sort((left, right) => String(left.full_name || "").localeCompare(String(right.full_name || ""), "pt-BR"));
    const rawRows = filtered.slice(from, from + pageSize);
    const ids = rawRows.map((row) => String(row.id)).filter(Boolean);
    let lastMap = new Map<string, string>();

    try {
      lastMap = await loadLastConsultations({ clinicId, patientIds: ids });
    } catch (error) {
      if (import.meta.env.DEV) console.warn("[usePatientsDirectory] loadLastConsultations error:", error);
    }

    return {
      total: filtered.length,
      supportsStatus: false,
      rows: rawRows.map((row) => {
        const id = String(row.id);
        const name = String(row.full_name || "Paciente").trim() || "Paciente";
        const phone = row.phone == null ? null : String(row.phone).trim() || null;
        const createdAt = row.created_at == null ? null : String(row.created_at);
        return {
          id,
          name,
          phone,
          createdAt,
          lastConsultationAt: lastMap.get(id) || null,
          status: deriveStatus(row, newCutoffIso),
        } satisfies PatientsDirectoryItem;
      }),
    };
  } catch (error) {
    throw new Error(friendlyPatientsListError(error));
  }
}

export const patientsQueryKeys = {
  clinic: (clinicId: string) => ["patients", "clinic", clinicId] as const,
  kpis: (clinicId: string) => ["patients", "kpis", clinicId] as const,
  directoryRoot: (clinicId: string) => ["patients", "directory", clinicId] as const,
  directory: (clinicId: string, args: { search: string; filter: PatientsFilter; page: number; pageSize: number }) =>
    ["patients", "directory", clinicId, args.search, args.filter, args.page, args.pageSize] as const,
};

export function patientsClinicQueryOptions(clinicId: string) {
  return queryOptions({
    queryKey: patientsQueryKeys.clinic(clinicId),
    queryFn: () => fetchPatientsClinic(clinicId),
    staleTime: 5 * 60 * 1000,
  });
}

export function patientsKpisQueryOptions(clinicId: string) {
  return queryOptions({
    queryKey: patientsQueryKeys.kpis(clinicId),
    queryFn: () => fetchPatientsKpis(clinicId),
    staleTime: 60 * 1000,
  });
}

export function patientsDirectoryQueryOptions(
  clinicId: string,
  args: { search: string; filter: PatientsFilter; page: number; pageSize: number }
) {
  return queryOptions({
    queryKey: patientsQueryKeys.directory(clinicId, args),
    queryFn: () => fetchPatientsDirectory({ clinicId, ...args }),
    staleTime: 60 * 1000,
  });
}

export async function prefetchPatientsPageData({
  queryClient,
  userId,
  pageSize = 10,
}: {
  queryClient: QueryClient;
  userId: string;
  pageSize?: number;
}) {
  const clinicId = await ensureClinicIdForViewer(queryClient, userId);
  if (!clinicId) return;

  await Promise.all([
    queryClient.ensureQueryData(patientsClinicQueryOptions(clinicId)),
    queryClient.ensureQueryData(patientsKpisQueryOptions(clinicId)),
    queryClient.prefetchQuery(
      patientsDirectoryQueryOptions(clinicId, {
        search: "",
        filter: "all",
        page: 1,
        pageSize,
      })
    ),
  ]);
}

export function usePatientsDirectory({
  userId,
  search,
  filter,
  page,
  pageSize,
}: {
  userId: string | null;
  search: string;
  filter: PatientsFilter;
  page: number;
  pageSize: number;
}) {
  const queryClient = useQueryClient();
  const debouncedSearch = useDebouncedValue(search, 250);

  const entryQuery = useQuery({
    ...entryGateQueryOptions(userId || ""),
    enabled: Boolean(userId),
  });

  const clinicId = String(entryQuery.data?.clinicId || "").trim() || null;

  const clinicQuery = useQuery({
    ...patientsClinicQueryOptions(clinicId || ""),
    enabled: Boolean(clinicId),
  });

  const kpisQuery = useQuery({
    ...patientsKpisQueryOptions(clinicId || ""),
    enabled: Boolean(clinicId),
  });

  const directoryQuery = useQuery({
    ...patientsDirectoryQueryOptions(clinicId || "", {
      search: debouncedSearch,
      filter,
      page,
      pageSize,
    }),
    enabled: Boolean(clinicId),
    placeholderData: keepPreviousData,
  });

  const loadError = useMemo(() => {
    if (entryQuery.error) return "Não foi possível identificar sua clínica. Faça login novamente.";
    if (entryQuery.isSuccess && !clinicId) return "Não foi possível identificar sua clínica. Faça login novamente.";
    if (directoryQuery.error instanceof Error) return directoryQuery.error.message;
    return null;
  }, [clinicId, directoryQuery.error, entryQuery.error, entryQuery.isSuccess]);

  const isInitialLoading =
    Boolean(userId) &&
    (entryQuery.isLoading || (Boolean(clinicId) && directoryQuery.isLoading && !directoryQuery.data));

  const loadingKpis = Boolean(clinicId) && kpisQuery.isLoading && !kpisQuery.data;

  const refetch = async () => {
    if (!clinicId) return;
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: patientsQueryKeys.kpis(clinicId) }),
      queryClient.invalidateQueries({ queryKey: patientsQueryKeys.directoryRoot(clinicId) }),
      queryClient.invalidateQueries({ queryKey: patientsQueryKeys.clinic(clinicId) }),
    ]);
  };

  return {
    clinicId,
    clinicName: clinicQuery.data?.name ? String(clinicQuery.data.name).trim() || null : null,
    supportsStatus: directoryQuery.data?.supportsStatus ?? false,
    loading: isInitialLoading,
    isInitialLoading,
    error: loadError,
    rows: directoryQuery.data?.rows ?? [],
    total: directoryQuery.data?.total ?? 0,
    loadingKpis,
    kpiError: kpisQuery.error instanceof Error ? kpisQuery.error.message : null,
    kpis: kpisQuery.data ?? null,
    refetch,
  };
}
