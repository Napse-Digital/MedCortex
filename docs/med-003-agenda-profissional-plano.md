# MED-003 — Profissional na agenda (base preparada, UI pendente)

## Feito nesta passada

- Migration `sql/migrations/0002_agenda_profissional.sql`:
  - `appointments.professional_member_id uuid` (nullable nesta fase);
  - índice único `clinic_members(id, clinic_id)` + **FK composta**
    `(professional_member_id, clinic_id) → clinic_members(id, clinic_id)` — garante no banco
    que o profissional pertence à mesma clínica do agendamento;
  - índice parcial `(clinic_id, professional_member_id, starts_at)`.
- Decisão mantida: profissional = `clinic_members` com role `doctor`. **Sem tabela nova.**

## Falta (próxima passada de MED-003)

1. **API** — `clinic-operations`:
   - aceitar/retornar `professional_member_id` em create/update/list de appointments
     (adapter `postgres-clinic-operations.adapter.ts` usa column allowlist — adicionar coluna);
   - validar com zod: obrigatório na criação quando a UI estiver pronta; rejeitar membro
     de outra clínica com erro claro (a FK já bloqueia, mas o erro deve ser legível);
   - endpoint `GET :clinicId/professionals` (filtro de `clinic_members` role `doctor`,
     `deleted_at is null`) — pode viver no clinic-operations até o módulo próprio.
2. **Contrato interno** — tipar `Appointment` (substituir `Record<string, unknown>` no port
   — começo da reescrita prevista em MED-004). `// candidato-cortexos` (conceito de agenda).
3. **UI — pontos que precisam de alteração** (`apps/medcortex-web`):
   - `src/pages/Agenda.tsx` (~1.2k linhas): formulário de criar/editar agendamento
     (select de profissional), filtro por profissional na toolbar, cor/agrupamento por
     profissional no FullCalendar;
   - `src/hooks/useAppointments.ts`: incluir `professional_member_id` no payload e cache;
   - `src/pages/Dashboard.tsx`: "agenda do dia" por profissional (opcional nesta fase).
4. **Backfill**: agendamentos legados ficam com `professional_member_id null` — exibir como
   "Sem profissional" e permitir atribuição em edição.

## Risco

`Agenda.tsx` é a maior página do app — orçar refator parcial (extrair o formulário de
agendamento para componente próprio antes de adicionar o campo).
