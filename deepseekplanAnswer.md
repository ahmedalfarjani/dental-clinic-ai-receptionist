# Implementation Plan — Phase 0 & Phase 1

Based strictly on DENTAL_CLINIC_MASTER_PRODUCT_SPEC_V1.md (SOURCE OF TRUTH).

## 1. What we need to build

**Phase 0 (Product validation)** — no software. Fieldwork with the pilot clinic to answer questions that shape the design:
- Actual WhatsApp workflow (which number, who answers, speed)
- Actual doctor availability process (who maintains schedules, can doctors self-maintain?)
- Current booking method
- The real no-show problem
- Frequency of voice notes (drives §10 transcription decision)
- Receptionist workflow
- Confirm Arabic RTL is the primary locale

**Phase 1 (Core infrastructure)** — the backbone, **no AI yet**:
- **Chatwoot** — shared receptionist inbox, message history, assignment, human takeover, staff collaboration (§7)
- **Evolution API** — WhatsApp transport for the one-clinic pilot (§8)
- **Clinic Backend** — business rules, availability, appointments, reminders, permissions, audit (§5)
- **PostgreSQL** — persistence (§14)
- **Patient/Lead model** — lead capture + basic pipeline
- **Basic inbox integration** — WhatsApp adapter ↔ backend ↔ Chatwoot

## 2. Required services

| Service | Role (per §5, §7, §8, §22) |
|---|---|
| Evolution API | Pilot WhatsApp transport (dedicated number, rate-limited, monitored) |
| Chatwoot | Receptionist inbox / human takeover |
| Clinic Backend | Authoritative data + business logic + transactions |
| PostgreSQL | Operational, lightweight DB (NOT an EHR) |
| OpenClaw (restricted) | **NOT in Phase 1** — Phase 3 only |

The **WhatsApp adapter** must normalize Evolution-specific behavior so no business logic depends on Evolution — preserving the clean migration path to Meta Cloud API (§8, §22).

## 3. Required dependencies

- Evolution API instance (self-hosted or hosted)
- Chatwoot instance (self-hosted)
- PostgreSQL
- A backend web framework + server (framework **not specified** in the doc — missing decision, see §8 below)
- Client libs: Evolution API, Chatwoot API, DB driver
- No AI/agent dependencies in Phase 1 (OpenClaw deferred to Phase 3)

## 4. Components / files

- **WhatsApp adapter** — normalized inbound/outbound message + transport-event interface
- **Clinic backend** (REST/service layer): Patients/Leads, Doctors, Services, Availability, Appointments (transactional, conflict prevention), Follow-ups, Reminders (deterministic), Audit events, Permissions
- **PostgreSQL schema** — all MVP entities (§14): `Clinic, User, Patient, Lead, Doctor, Service, DoctorAvailability, Appointment, Conversation, ConversationEvent, FollowUpTask, Reminder, AuditEvent`
- **Chatwoot integration** — conversation/context sync, clinic-context panel hooks
- **Receptionist dashboard** — main screen (§15): WhatsApp Inbox + Clinic Context panel, `[TAKE OVER]`
- **Manager view** — minimal KPI metrics (§16)
- **Config/secrets** — Evolution credentials, Chatwoot tokens, DB connection

## 5. How they communicate

```
Evolution API ──webhooks──▶ WhatsApp Adapter ──normalized events──▶ Clinic Backend ──▶ PostgreSQL
        ▲                                                          │
        │◀── outbound send (via adapter) ◀──────────────────────────┘
Clinic Backend ◀──▶ Chatwoot API (conversations, assignment, takeover)
Clinic Backend ──▶ Receptionist/Manager dashboards (context panel, KPIs)
```

- Evolution emits events → adapter normalizes → backend persists and routes.
- Backend is the **single source of truth** for appointments/availability (AI later only calls approved backend tools).
- Chatwoot owns the human inbox; backend supplies the clinic-context panel and takeover/resume state.

## 6. What must be tested (Phase 1 scope)

- **WhatsApp adapter normalization** — Evolution payloads → normalized events (proves Meta migration path)
- **Patient/Lead capture** — inbound message → patient/lead record + pipeline stage
- **DB schema** — entities, relationships, migrations, audit rows
- **Chatwoot integration** — conversation creation, message sync, assignment/takeover, context panel data
- **Inbox flow** — message in Evolution → shown in Chatwoot; reply out through adapter
- **Rate limiting / monitoring / manual fallback** for the pilot number
- **Auth/authorization** for backend + dashboard access

*(Appointment conflict-prevention, reminders, reschedule, no-response queue are Phase 2 — build the data model now, test those behaviors in Phase 2.)*

---

## Decisions asked for

**What should we install first?**
PostgreSQL, then the backend framework + WhatsApp adapter skeleton, then Chatwoot and Evolution API instances (the latter two can spin up in parallel with backend work).

**What should we NOT install yet?**
- **OpenClaw** (Phase 3)
- **Meta WhatsApp Cloud API** (Phase 5, production)
- **Hermes** (future R&D)
- **Twinny** (future alternative)
- Any **voice-transcription** service (deferred, §10)
- No AI/agent dependencies during Phase 1 at all

**What is the first implementation task?**
**Complete Phase 0 product validation** with the clinic — its answers (voice-note frequency, availability process, receptionist workflow) directly shape the Phase 1 schema and adapter. The first *software* task once approved: stand up PostgreSQL with the §14 data model and the backend skeleton.

**Are any decisions still missing?** Yes:
1. **Backend language/framework** (Node/Express, Python/FastAPI, Go, etc.) — not specified in the spec.
2. **Deployment target** for Chatwoot & Evolution (Docker/self-hosted on a VPS, or hosted services).
3. **Hosting for PostgreSQL** (local vs cloud).
4. Whether **Arabic RTL** is the default UI locale from day one (spec §15 lists it; Phase 0 should confirm).
5. Exact **doctor availability maintenance** path (who enters it, before Phase 2) — resolved in Phase 0.
6. **Ops/team** — who runs and monitors the Evolution API instance during the pilot.
