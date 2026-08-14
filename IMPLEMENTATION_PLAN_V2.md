# IMPLEMENTATION_PLAN_V2.md

Based strictly on `DENTAL_CLINIC_MASTER_PRODUCT_SPEC_V2.md` (SOURCE OF TRUTH).

Stack: Node.js 22 · TypeScript strict · Fastify · PostgreSQL · Drizzle ORM · Zod · drizzle-kit · Vitest · Evolution API (pilot) · Chatwoot · node-cron (in-process scheduler). OpenClaw = Phase 3 only.

---

## Phase 0 — Clinic Validation

### 1. Objective
Confirm real operational facts with the pilot clinic before any development so the system matches reality. No software is built in this phase.

### 2. Components
- Interview/observation session with the clinic owner, receptionist, and doctors.
- A short written questionnaire (Arabic/English).
- A checklist of facts to confirm (§18 of V2).

### 3. Dependencies
- Access to the pilot clinic and its staff.
- A dedicated clinic WhatsApp number decision (who owns it, where it is hosted).
- Clinic timezone confirmation (`Africa/Tripoli` default from §24.3).

### 4. Files/modules created
None (documentation only, e.g. a notes file external to the repo).

### 5. Communication
- Humans ↔ planning team. No system communication.

### 6. Tests required
None (validation only). Deliverable is a signed-off fact sheet.

### 7. Definition of Done
Confirmed with the clinic (§18 of V2):
- actual WhatsApp workflow (which number, who answers, speed)
- actual doctor availability process (who maintains, can doctors self-maintain)
- current booking method
- actual no-show problem
- frequency of voice notes (§10 rule applies)
- receptionist workflow
- whether daily attendance check-in is a desired routine (§24)
- final check-in time preference and no-response window (defaults 07:00 / 120 min)
- pilot doctor list, their WhatsApp numbers, and start/end dates (data for seeding)

### 8. Dependencies on previous phases
None.

---

## Phase 1 — Infrastructure

### 1. Objective
Stand up the operational core: PostgreSQL, the Fastify clinic backend, the normalized WhatsApp adapter, Evolution API, Chatwoot, the deterministic scheduler, authentication, configuration/secrets, and logging/audit. No AI, no booking logic, no attendance dispatch yet.

### 2. Components

- **PostgreSQL** — operational, lightweight DB (§14).
- **Clinic Backend (Fastify, Node 22, TypeScript strict)** — source of truth for all business data (§5).
- **WhatsApp Adapter** — normalized inbound/outbound interface; business logic never depends on Evolution (§8).
- **Evolution API** — pilot WhatsApp transport (dedicated number, rate limited, monitored, manual fallback) (§8).
- **Chatwoot** — receptionist inbox (reuse: messages, assignment, takeover) (§7).
- **Scheduler** — in-process deterministic node-cron engine, DB-backed due logic (§5, §12, §24).
- **Authentication** — API keys (hashed) + sessions; RBAC roles: receptionist, doctor, manager (§7, §24.14).
- **Configuration/secrets** — zod-validated env; `.env.example`; webhook shared secrets (§24.14).
- **Logging/audit** — structured logger + `AuditEvent` domain (§24.15).

### 3. Dependencies
- Node.js 22, npm (or pnpm), Docker (local dev) or Docker on the VPS.
- PostgreSQL 16; Evolution API instance; Chatwoot instance.
- npm packages: fastify, drizzle-orm, pg, drizzle-kit (dev), zod, node-cron, pino (via Fastify), vitest (dev), typescript (dev), dotenv (config).
- Evolution/Chatwoot connection credentials (from Phase 0).

### 4. Files/modules created (per the V2-approved directory plan)

```
src/index.ts                 bootstrap: env, plugins, listen
src/app.ts                   buildApp() for testing via inject()
src/config.ts                zod-validated env
src/server.ts                fastify instance + plugin registration
src/plugins/                 cors, rate-limit, error-handler, auth, websocket
src/db/client.ts             pg pool + drizzle instance
src/db/schema.ts             all §14 entities
src/db/migrate.ts
src/db/migrations/           drizzle-kit output
src/domains/{patients,leads,doctors,services,availability,appointments,conversations,reminders,followups,attendance,audit}/
src/integrations/whatsapp/adapter.interface.ts
src/integrations/whatsapp/evolution/{client.ts,webhook.ts}
src/integrations/whatsapp/types.ts
src/integrations/chatwoot/{client.ts,webhook.ts}
src/auth/{apiKey.ts,session.ts,roles.ts}
src/jobs/{reminder.ts,noresponse.ts}
src/utils/ logger.ts
tests/unit/ tests/integration/ tests/contract/
```

### 5. Communication between components

```
Evolution API ──webhooks──▶ WhatsApp Adapter (normalize) ──▶ Clinic Backend ──▶ PostgreSQL
        ▲                                                      │
        │◀── sendText/sendMedia via adapter ◀───────────────────┘
Clinic Backend ◀──▶ Chatwoot API (conversations, assignment, takeover, context panel)
Scheduler (node-cron) ──▶ invokes backend job services (idempotent, DB-backed)
Staff dashboard ──▶ Backend REST APIs (auth required)
```

- Adapter exposes only the normalized `WhatsAppAdapter` interface to the rest of the system.
- Webhook endpoints (`/webhooks/evolution`, `/webhooks/chatwoot`) verify shared secrets before processing.
- Scheduler does not decide recipients; it only triggers backend job functions.

### 6. Tests required
- Contract: Evolution payload fixtures → normalized events (the Meta-migration guarantee, §8).
- Integration: `buildApp()` + `app.inject()` + test DB — webhook → normalize → persist.
- Chatwoot: mocked client — correct calls on conversation create/sync/takeover.
- Auth: API key / session / RBAC enforcement.
- DB: migration applies cleanly; all §14 tables created.

### 7. Definition of Done
- Backend boots, connects to PostgreSQL, migrations apply.
- Evolution inbound message → normalized event → Patient/Lead persisted → echoed to Chatwoot.
- Chatwoot reply → sent out via Evolution through the adapter.
- Auth + rate limiting active on API and webhook surfaces.
- `AuditEvent` written for material actions.
- All §14 entities present in schema.

### 8. Dependencies on previous phases
- Phase 0 fact sheet (which number, connection details, staff roles).

---

## Phase 2 — Clinic Operations

### 1. Objective
Implement the operational backbone in the exact order that makes the clinic usable without AI: clinics/users/receptionists, doctors (with full attendance fields), services, availability, appointments, reminders, follow-ups, and the deterministic Doctor Daily Attendance Check-in (§24).

### 2. Components (implementation order)
1. **Clinics** — `Clinic` entity; seed the one pilot clinic.
2. **Users** — `User` entity; roles `receptionist | doctor | manager`.
3. **Receptionists** — create receptionist user(s) with RBAC.
4. **Doctors** — `Doctor` with `clinicId`, `whatsappNumber`, `active`, `attendanceCheckinEnabled`, `startDate`, `endDate` (§14).
5. **Doctor WhatsApp numbers** — stored on Doctor, unique, used ONLY for sender matching (§24.8). **Never hard-coded.**
6. **Doctor active/inactive** — `active` boolean drives eligibility.
7. **Doctor start/end dates** — membership window; null end = ongoing (§24.4).
8. **Doctor daily attendance check-in** — full §24 flow (details below).
9. **Services** — approved service catalog.
10. **Availability** — `DoctorAvailability` from structured data (§11).
11. **Appointments** — transactional create/hold, conflict prevention, booking ref, status machine (§11).
12. **Reminders** — deterministic `PENDING → REMINDER_SENT → CONFIRMED | RESCHEDULE_REQUESTED | NO_RESPONSE` (§12).
13. **Follow-ups** — `FollowUpTask` with `kind` discriminator (§14).
14. **Audit events** — `AuditEvent` for every material action (§24.15).

### Doctor Daily Attendance Check-in (special attention)

**Data (never hard-coded):** doctor WhatsApp numbers, active status, dates, and check-in enable flag all live in DB and are edited from the dashboard (§24.11). A new doctor is added via `POST /api/v1/doctors`; disabling = `PATCH /api/v1/doctors/:id` set `active=false` or `endDate` — drops out of eligibility with no code change (§24.4).

**Eligibility (backend-computed only):** `active=true AND attendanceCheckinEnabled=true AND clinicId=current AND startDate<=today AND (endDate IS NULL OR endDate>=today)` (§24.4).

**Dispatch job** (`attendanceDispatch`): runs at `CHECKIN_TIME` (ClinicSetting, default 07:00, Africa/Tripoli). For each eligible doctor: upsert `DoctorAttendance` (idempotent, unique `(doctorId, attendanceDate)`), send clinic-approved Arabic template via `WhatsAppAdapter.sendText(doctor.whatsappNumber, msg)`, status → `CHECKIN_SENT`, store `checkinMessageId` (§24.7, §24.8).

**Inbound reply capture:** doctor replies via the same webhook path; backend matches `remoteJid` → `doctor.whatsappNumber`; attaches `responseRaw`/`respondedAt`. **Phase 2 (no AI):** status → `NEEDS_RECEPTIONIST_ACTION` for staff confirmation (§24.8.7). AI interpretation is Phase 3.

**No-response job** (`attendanceNoResponse`, ~15 min): any row still `CHECKIN_SENT` older than `CHECKIN_NO_RESPONSE_WINDOW` → `NO_RESPONSE` + `FollowUpTask(kind=attendance_no_response)` + audit (§24.9).

**Failed-message handling:** send failure keeps status, captures failure, retries; after N attempts surfaces in dashboard and escalates to receptionist; no fabricated status (§24.10).

**Override:** `POST /api/v1/attendance/:id/override` — staff-only, sets override fields + audit (§24.12).

**Status lifecycle:** `PENDING → CHECKIN_SENT → CONFIRMED | NEEDS_RECEPTIONIST_ACTION | NO_RESPONSE` (§24.7).

### 3. Dependencies
- Phase 1 infra (backend, DB, adapter, scheduler engine, auth).
- node-cron (already added in Phase 1).
- Phase 0 doctor roster data (for seeding).

### 4. Files/modules created
- `src/domains/clinics/`, `users/`, `receptionists` (as users with role), `doctors/`, `attendance/`, `services/`, `availability/`, `appointments/`, `reminders/`, `followups/`, `audit/`
- `src/jobs/attendanceDispatch.ts`, `src/jobs/attendanceNoResponse.ts`
- REST routes under `/api/v1/doctors`, `/api/v1/attendance`, `/api/v1/services`, `/api/v1/availability`, `/api/v1/appointments`, `/api/v1/reminders`, `/api/v1/followups`, `/api/v1/audits`, `/api/v1/clinic-settings`
- `DoctorAttendance`, `ClinicSetting` schema + migrations (added to Phase 1 schema or new migration).

### 5. Communication between components
```
Scheduler ──(07:00)──▶ attendanceDispatch service ──▶ eligibility query ──▶ WhatsAppAdapter.sendText ──▶ Evolution
Doctor reply ──▶ /webhooks/evolution ──▶ adapter normalize ──▶ attendance service (match phone) ──▶ DoctorAttendance
Scheduler ──(15 min)──▶ attendanceNoResponse ──▶ status NO_RESPONSE ──▶ FollowUpTask
Receptionist dashboard ──▶ attendance APIs (list/override) ──▶ DoctorAttendance + AuditEvent
```

### 6. Tests required
- Eligibility unit tests (active, enabled, dates, clinic) — boundary dates.
- Dispatch idempotency (unique constraint; run twice = one row).
- No-response timing (window boundary).
- Override RBAC (receptionist/manager yes, doctor/agent no).
- Sender-verification: spoofed number cannot update attendance (§24.14).
- Appointment transaction: re-check availability, prevent double-booking, return alternatives on conflict (§11).
- Reminder state machine transitions (§12).

### 7. Definition of Done
- Receptionist can add/edit/activate/deactivate doctors, set WhatsApp numbers and dates, enable/disable check-in — all from the dashboard, no code, no hard-coded numbers.
- Attendance dispatch + no-response + override work deterministically without AI.
- Appointments, reminders, follow-ups work transactionally.
- All material actions audited.

### 8. Dependencies on previous phases
- Phase 1 (adapter, DB, auth, scheduler). Phase 0 (roster data).

---

## Phase 3 — OpenClaw Integration

### 1. Objective
Add the restricted OpenClaw agent layer for WhatsApp conversation understanding and approved actions. **OpenClaw owns no authoritative clinic data.** It only interprets language and calls approved backend tools; the backend validates and transacts everything (§6, §17).

### 2. Components
- **OpenClaw (restricted)** — separate Node process/gateway; configured with ONLY the approved tool set (§6).
- **Approved tools** (exposed by the backend, consumed by OpenClaw):
  - `get_patient_context`
  - `search_approved_services`
  - `get_verified_availability`
  - `create_or_hold_appointment`
  - `request_cancel_or_reschedule`
  - `create_follow_up_task`
  - `handoff_to_receptionist`
  - `send_approved_message`
  - `record_doctor_attendance`
  - `request_doctor_reply_clarification`
- **Backend tool surface** — HTTP/MCP endpoints (`/tools/*`) behind a narrow, audited agent API key (§24.14).
- **Conversation orchestration** — inbound WhatsApp events route to OpenClaw when `AI_ACTIVE`; paused (`AI_PAUSED`) when receptionist took over (§13).

### 3. Dependencies
- Phase 1 + 2 (backend, tools must exist first).
- OpenClaw installation and configuration (Phase 3 only — NOT now).
- An LLM provider key for OpenClaw.

### 4. Files/modules created
- `src/tools/` — one module per approved tool; each validates + audits.
- `src/integrations/openclaw/` — gateway bridge (approved tool registration, agent auth).
- OpenClaw config (external to this repo or a committed reference `openclaw.example.json`).

### 5. Communication between components
```
Inbound WhatsApp ──▶ adapter ──▶ backend (match patient/doctor)
   ──▶ if AI_ACTIVE and routine path ──▶ OpenClaw (understand + choose tool)
   ──▶ OpenClaw ──▶ /tools/* (agent key) ──▶ backend validates + transacts + audits ──▶ adapter send ──▶ WhatsApp
   ──▶ if AI_PAUSED or exception ──▶ no automation; receptionist via Chatwoot
Doctor attendance reply ──▶ backend routes to OpenClaw ──▶ record_doctor_attendance ──▶ backend validates row + eligibility ──▶ CONFIRMED | NEEDS_RECEPTIONIST_ACTION
```

### 6. Tests required
- Tool authorization: agent key cannot call staff APIs; staff keys cannot call tools.
- Each tool: invalid/missing params rejected; audit written on every call.
- `record_doctor_attendance`: only valid for existing row + eligible doctor; cannot override (§24.12).
- Takeover/resume: automation pauses on takeover, resumes only on explicit return (§13).
- Arabic response generation smoke tests (approved phrasing).

### 7. Definition of Done
- OpenClaw understands Arabic/English operational requests, asks minimal questions, and only ever calls approved tools.
- AI never decides which doctors receive the check-in, never enrolls/disables doctors, never overrides attendance (§6, §24).
- Attendance replies interpreted by AI route through `record_doctor_attendance` and land as `CONFIRMED` or `NEEDS_RECEPTIONIST_ACTION`.

### 8. Dependencies on previous phases
- Phases 1–2 (all tools must be implemented and tested first).

---

## Phase 4 — Receptionist Interface

### 1. Objective
Deliver the minimum clinic dashboard so the receptionist manages the whole clinic **without OpenClaw, terminal, prompts, agent configuration, or any technical tooling** (§7, §15).

### 2. Components
- **Chatwoot inbox** (shared, assignment, takeover) — reused, not rebuilt (§7).
- **Clinic context panel** — patient, lead stage, service intent, doctor preference, appointment status, booking ref, last verified availability, pending task, AI action history, takeover/resume controls (§7).
- **Today's Attendance panel** — per-doctor status chips, send time, raw reply; queue filters `NEEDS_RECEPTIONIST_ACTION` and `NO_RESPONSE`; one-click override (§24.10, §24.11).
- **Pending confirmations + follow-ups queue** (§15).
- **Doctor management** — add/edit doctor, WhatsApp number, active status, start/end dates, check-in enable/disable (§24.11).
- **Manager view (minimal)** — the §16 metrics (§20), no advanced BI.

### 3. Dependencies
- Phase 1–3 (data + APIs + AI status flags).

### 4. Files/modules created
- Frontend (small) or Chatwoot-plugin/context integration:
  - Clinic context panel widget
  - Today's Attendance panel + override controls
  - Doctor roster management screen
  - Follow-up/confirmation queue views
  - Manager metrics screen (minimal)
- Backend: dashboard API routes consumed by these views.

### 5. Communication between components
```
Receptionist (browser) ──▶ Chatwoot (inbox, assignment, takeover) ◀──▶ Backend (context panel data)
Receptionist (dashboard) ──▶ Backend APIs ──▶ doctors/attendance/followups/audits
Takeover click ──▶ Backend sets AI_PAUSED ──▶ automation stops; Resume returns to AI (§13)
```

### 6. Tests required
- E2E: receptionist opens inbox, sees WhatsApp thread + patient context, clicks TAKE OVER, replies manually, sees attendance panel and overrides.
- RBAC: receptionist cannot access manager-only settings.
- Arabic RTL rendering (MVP MUST HAVE #13).

### 7. Definition of Done
- Receptionist performs every required operation from the dashboard alone (no terminal/agent/prompts).
- Attendance, doctors, follow-ups, and confirmations are visible and actionable.
- Human takeover pauses AI; explicit resume returns control (§13).

### 8. Dependencies on previous phases
- Phases 1–3.

---

## Phase 5 — Patient Booking

### 1. Objective
Deliver the complete patient booking flow end-to-end through WhatsApp, with the backend as the transaction authority (§11, §19).

### 2. Components
Full flow:
```
WhatsApp inquiry
  → intent (OpenClaw, Phase 3)
  → required questions only (§2 "ask only necessary questions")
  → verified availability from backend (get_verified_availability)
  → patient selects
  → transactional booking (create_or_hold_appointment) — re-check, prevent duplicates, create/hold, booking ref, log (§11)
  → WhatsApp confirmation
  → 24h reminder (deterministic)
  → CONFIRMED | RESCHEDULE_REQUESTED | NO_RESPONSE (§12)
  → receptionist exception handling (§13)
```

### 3. Dependencies
- Phases 1–4.

### 4. Files/modules created
- Booking tool endpoints (Phase 3 already defines `/tools/*`); add booking flow orchestration + confirmation/reminder message templates.
- Reschedule/cancel request handling.
- Availability conflict/alternative responses (§11).

### 5. Communication between components
```
Patient ──▶ Evolution ──▶ adapter ──▶ OpenClaw (intent/questions) ──▶ /tools/availability ──▶ backend verified slots ──▶ OpenClaw presents ──▶ patient selects ──▶ /tools/appointments ──▶ transactional commit ──▶ confirmation via adapter
Reminder scheduler ──▶ backend ──▶ reminder message ──▶ response handled (confirm/reschedule/no-response)
```

### 6. Tests required
- Booking transaction under concurrency (exactly one succeeds, others get verified alternatives).
- Duplicate booking prevention.
- Confirmation + reminder + no-response state transitions.
- Slot-unavailable failure case (§19: system refuses to invent, returns new verified slots, receptionist can intervene).
- Reschedule/cancel flows.

### 7. Definition of Done
- Full §19 ten-minute demo story works, including the failure case.
- Reminder and confirmation flows deterministic (no AI memory involved).

### 8. Dependencies on previous phases
- Phases 1–4.

---

## Phase 6 — Pilot

### 1. Objective
Deploy to ONE real dental clinic and observe real usage, measuring the §20 success metrics.

### 2. Components
- One clinic, one dedicated WhatsApp number (Evolution), limited doctors and services (§18 Phase 4).
- Monitoring (WhatsApp connection uptime, send failures, error rates).
- Manual fallback (receptionist + the clinic's existing phone/WhatsApp).
- Backups (PostgreSQL dumps, scheduled).
- Logging (structured; audit trail).
- Daily review (staff + implementation team; measure §20 KPIs).

### 3. Dependencies
- All phases 0–5.

### 4. Files/modules created
- Deployment config for the single VPS (docker-compose; §12 of the approved plan).
- Monitoring/logging configuration.
- Backup scripts.
- A daily-review checklist derived from §20 metrics.

### 5. Communication between components
Single VPS: `postgres` + `evolution-api` + `chatwoot` + `backend` (+ `openclaw`) behind one compose network; env/secrets via `.env`; logs aggregated; backups scheduled.

### 6. Tests required
- Smoke tests on the live instance.
- Rate limiting verified on the pilot number (§8).
- Manual fallback drill (receptionist takes over a live conversation).

### 7. Definition of Done
- Live for one clinic; daily reviews running; §20 metrics being collected; clinic staff using the dashboard.

### 8. Dependencies on previous phases
- Phases 0–5.

---

## Phase 7 — Production Readiness

### 1. Objective
Prepare for selling to multiple clinics safely. Change only what is required; do not expand feature scope.

### 2. Components
- **Meta WhatsApp Cloud API migration** — new adapter implementation behind the same normalized `WhatsAppAdapter` interface (§8, §22).
- **Multi-clinic architecture** — `clinicId` already on rows; formalize tenant isolation, per-clinic settings and numbers (§9 LATER: multi-clinic tenancy).
- **Security** — full security review, secret rotation, least-privilege agent keys (§24.14).
- **Backups** — verified restore procedure.
- **Monitoring** — uptime, alerting, send-failure dashboards.
- **Onboarding** — standardized per-clinic setup (number, doctors, services, settings).
- **Tenant isolation** — enforce clinicId scoping at the query layer and in the dashboard.

### 3. Dependencies
- Phase 6 pilot learnings; Meta Cloud API approval/credentials.

### 4. Files/modules created
- `src/integrations/whatsapp/meta/` (new adapter implementation).
- Multi-tenant middleware/query scoping.
- Onboarding runbook + scripts.
- Security/monitoring/backup configuration.

### 5. Communication between components
Same topology as pilot; only the WhatsApp transport changes (Evolution → Meta) behind the adapter interface; per-clinic routing by `clinicId`.

### 6. Tests required
- Adapter contract parity: Meta payloads produce the same normalized events (contract tests extended).
- Tenant isolation tests (cross-clinic data access denied).
- Restore-from-backup drill.
- Security review findings resolved.

### 7. Definition of Done
- Clean Meta migration with zero business-logic changes.
- Multi-clinic isolation proven by tests.
- Runbooks for onboarding, backup/restore, rollback (§18 Phase 5).

### 8. Dependencies on previous phases
- Phases 0–6.

---

# Implementation Order

Build strictly in this order. Each step is gated on the previous.

1. **Phase 0 — Clinic Validation** (no code): sign off the fact sheet (workflow, availability, no-show, voice notes, roster with real WhatsApp numbers/dates, check-in time, no-response window).
2. **Scaffold the Node/TS backend** (package.json, tsconfig strict, .env.example, drizzle.config.ts, Fastify app/server, config.ts, error handling, vitest wiring) — no domain logic.
3. **Drizzle schema for all §14 entities** (incl. Doctor fields, DoctorAttendance, ClinicSetting, FollowUpTask.kind) + first migration + db/client.ts.
4. **Auth + RBAC + rate limiting + audit plumbing** (users, clinic, api keys/sessions, roles; AuditEvent writes).
5. **WhatsApp adapter interface + Evolution implementation** + `/webhooks/evolution` + contract tests.
6. **Chatwoot integration** (client + webhook) + echo of inbound messages + context panel data API.
7. **Patients/Leads + Conversations/ConversationEvent** domain + capture/dedupe.
8. **Doctors domain + roster management APIs** (add/edit, WhatsApp number, active, dates, check-in flag) — dashboard APIs.
9. **Attendance domain + scheduler jobs** (dispatch @ 07:00, no-response @ 15 min) + reply capture + override API (deterministic, no AI).
10. **Services + availability** domains (structured data).
11. **Appointments domain** (transactional create/hold, conflict prevention, booking ref, status machine).
12. **Reminders + follow-ups** (deterministic state machines; FollowUpTask kinds incl. attendance).
13. **Receptionist dashboard (Phase 4):** Chatwoot inbox integration + clinic context panel + Today's Attendance panel + override + doctor management + confirmations/follow-ups queue + minimal manager view.
14. **OpenClaw integration (Phase 3):** approved tools (`/tools/*`), agent key auth, intent handling, Arabic responses, attendance interpretation via `record_doctor_attendance`.
15. **Patient booking flow (Phase 5):** confirmation + reminder + reschedule/cancel + no-response handling; run the §19 demo.
16. **Pilot deploy (Phase 6):** single VPS compose, monitoring, backups, manual fallback, daily review of §20 metrics.
17. **Production readiness (Phase 7):** Meta adapter, multi-tenant isolation, security review, onboarding runbooks.

---

# Report

### 1. Exact implementation order
The 17 steps above, strictly sequential (each depends on the prior).

### 2. What we need to install first
- Node.js 22 (local dev), npm/pnpm.
- Docker Desktop or Docker Engine (for PostgreSQL 16, Evolution API, Chatwoot).
- npm packages (scaffold): `fastify`, `drizzle-orm`, `pg`, `zod`, `node-cron`, `pino`, and dev: `typescript`, `tsx`, `drizzle-kit`, `vitest`, `@types/node`, `@types/pg`.

### 3. What we should NOT install yet
- **OpenClaw** (Phase 3 only).
- **Meta WhatsApp Cloud API** (Phase 7 only).
- **Hermes / Twinny** (future).
- Any voice-transcription service (§10 — only if clinic evidence demands it).
- Any LLM provider keys/agents (Phase 3).

### 4. First coding task after the plan is approved
Scaffold the Node/TS backend: `package.json`, strict `tsconfig.json`, `.env.example`, `drizzle.config.ts`, Fastify `app.ts`/`server.ts`, `config.ts`, error handler, and a Vitest harness proving the stack runs.

### 5. Unresolved decisions in V2
1. Whether **doctors can maintain availability themselves** (V2 §18 asks; affects Phase 2 availability UX).
2. **Check-in message template text** (Arabic) requires clinic sign-off (§24.8).
3. **No-response window default** 120 min and **check-in time** 07:00 — confirm per clinic (Phase 0).
4. **Voice-note transcription** enable/disable — deferred by §10 rule pending pilot evidence.
5. **Frontend form factor** for the dashboard (Chatwoot plugin/widget vs small standalone web app) — V2 prescribes Chatwoot + context panel but not the exact build mechanism.
6. Whether **doctors self-maintain availability** or receptionist maintains it for them (Phase 0).

### 6. Technical risks
1. **Evolution API stability** — unofficial WhatsApp transport can disconnect; mitigated by adapter abstraction, monitoring, manual fallback, and §8 migration plan.
2. **Sender spoofing on attendance** — mitigated by strict `remoteJid`→`whatsappNumber` matching (§24.14); still, WhatsApp number reuse across clinics must be guarded later.
3. **Concurrency on appointment slots** — must be handled inside `db.transaction()` with row locks; concurrency test required (Phase 5).
4. **Timezone correctness** — all scheduling and date bucketing must follow `CLINIC_TIMEZONE` (Africa/Tripoli); a single misconfiguration silently shifts check-ins/reminders.
5. **Arabic NLP ambiguity** — Phase 2 deliberately routes replies to receptionist (no unreliable rule-based NLP); AI interpretation only in Phase 3.
6. **Low-cost VPS headroom** — running PostgreSQL + Evolution + Chatwoot + backend (+ OpenClaw later) on one small VPS; capacity must be verified in Phase 6.
7. **Chatwoot↔backend state sync** — takeover/resume (`AI_PAUSED`/`AI_ACTIVE`) must be authoritative in the backend; webhook lag must not allow double-sends.

---

End of plan. No application code was written; nothing was installed; the Master Specification was not modified. Awaiting approval to begin Step 2 (first coding task).
