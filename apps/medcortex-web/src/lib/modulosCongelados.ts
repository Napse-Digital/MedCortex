/**
 * MED-002 (NAPSE-40) — flag de módulos congelados no MVP do MedCortex.
 *
 * Congelados: billing Asaas, WhatsApp (Meta/Evolution), agente IA (CortexAI/Gemini),
 * Google Calendar, relatórios e webhooks externos. Código preservado; fora do fluxo ativo.
 *
 * Para reativar em desenvolvimento: VITE_ATIVAR_MODULOS_CONGELADOS=true
 * (o backend exige também ATIVAR_MODULOS_CONGELADOS=true e as credenciais das integrações).
 *
 * // candidato-cortexos (mecanismo de feature flag por vertical)
 */
export const MODULOS_CONGELADOS =
  String(import.meta.env.VITE_ATIVAR_MODULOS_CONGELADOS ?? "")
    .trim()
    .toLowerCase() !== "true";
