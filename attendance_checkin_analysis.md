# Doctor Daily Attendance Check-in — Architecture Analysis

## Verdict up front

- Feature **fits the existing architecture cleanly** — it's a deterministic operational flow owned by the backend, exactly like the reminder engine (§12). No stack change.
- Data model needs **one new entity** (`DoctorAttendance`) and **5 fields added to `Doctor`**.
- No separate `ClinicDoctor` entity for the MVP (single clinic per spec §9/LATER).
- AI (OpenClaw) involvement is minimal and bounded: it only interprets a doctor's reply; **backend decides recipients**.

---

## 1. Recommended architecture

```
                       ┌────────────────────────────────────────────┐
 07:00 (config)        │  Scheduler (attendanceDispatch job)        │
 ────────────────────▶ │  • reads clinic settings (time/tz/window)   │
                       │  • selects ELIGIBLE doctors (backend rule)  │
                       │  • upsert DoctorAttendance (idempotent)     │
                       │  • sends template via WhatsAppAdapter       │
                       └────────────────────┬───────────────────────┘
                                            ▼
                                  WhatsAppAdapter.sendText
                                            │
 Doctor reply ──▶ POST /webhooks/evolution ─┴─▶ normalize
                                            ▼
                               match sender → doctor.whatsappNumber
                                            ▼
                         find today's DoctorAttendance row
                                            ▼
              Phase 2 (deterministic): record raw reply, flag staff
              Phase 3 (AI): route reply to OpenClaw → interpretation
                                            ▼
                          record_doctor_attendance (approved tool)
                                            ▼
                     status CONFIRMED | NEEDS_RECEPTIONIST_ACTION
                                            ▼
              no-response job → NO_RESPONSE → FollowUpTask → dashboard
```

Key principle: **backend decides WHO, scheduler decides WHEN, adapter sends WHERE, AI decides only WHAT the reply meant** — and even that is validated against the DoctorAttendance row by the backend.

---

## 2. Required data-model changes

### a) `Doctor` — add 5 fields
| Field | Type | Notes |
|---|---|---|
| `clinicId` | FK | clinic membership (tenancy already modeled) |
| `whatsappNumber` | text, unique | sender matching for replies |
| `active` | boolean | master on/off |
| `attendanceCheckinEnabled` | boolean | per-doctor opt-out (§8) |
| `startDate` / `endDate` | date, nullable | membership window; null end = ongoing (§8, §9) |

Eligibility rule (backend-only): `active = true AND attendanceCheckinEnabled = true AND clinicId = current AND startDate <= today AND (endDate IS NULL OR endDate >= today)`. Rule #6 (stop sending when no longer active) is satisfied automatically: leaving = set `endDate`/`active=false` → drops out of eligibility with **no code change** (rule #7).

### b) `DoctorAttendance` — NEW entity (required)
Daily, per-doctor, auditable record.

| Field | Type |
|---|---|
| `id` | PK |
| `clinicId` | FK |
| `doctorId` | FK |
| `attendanceDate` | date |
| `status` | enum: `PENDING` → `CHECKIN_SENT` → `CONFIRMED` \| `NEEDS_RECEPTIONIST_ACTION` \| `NO_RESPONSE` |
| `checkinMessageId` | text (thread replies to it) |
| `sentAt`, `respondedAt` | timestamps |
| `responseRaw` | text (raw doctor reply, kept for audit) |
| `overrideBy`, `overrideAt`, `overrideReason` | staff override fields |
| `createdAt`, `updatedAt` | timestamps |

Unique constraint `(doctorId, attendanceDate)` → guarantees idempotency / one check-in per doctor per day.

### c) `ClinicSetting` — small key/value table (recommended)
`CHECKIN_TIME` (default `07:00`), `CHECKIN_NO_RESPONSE_WINDOW` (default e.g. `120` min), `CLINIC_TIMEZONE` (default `Africa/Tripoli`). This makes the time **configurable from the dashboard without code** (rule: "configurable time, initially 07:00").

### d) `FollowUpTask` — add `kind` discriminator
`kind: 'attendance_no_response' | 'attendance_reply_needs_action' | ...` so attendance work lands in the existing receptionist queue (§12 "no response" is already a follow-up category).

### ClinicDoctor entity? **Not needed for MVP.**
- The feature is fundamentally single-clinic (spec §14, multi-clinic is §9/LATER).
- `startDate`/`endDate` on `Doctor` already express membership lifecycle (§9 "joining and leaving").
- Adding `ClinicDoctor` now = premature abstraction against spec's "keep the DB operational and lightweight."
- **Migration note:** if multi-clinic becomes real, split `clinicId/startDate/endDate/attendanceCheckinEnabled` into a `ClinicDoctor` join table — a clean, additive migration.

---

## 3. Required API / tool boundaries

**Staff APIs (RBAC: receptionist/manager)**
- `GET /api/v1/attendance?date=...` — today's list per doctor
- `POST /api/v1/attendance/:id/override` — { status, reason }
- `POST /api/v1/doctors` · `PATCH /api/v1/doctors/:id` — roster management from dashboard (rule #7)
- `PATCH /api/v1/clinic-settings` — change check-in time/window (manager)

**Approved OpenClaw tools (Phase 3 — 2 new, added to the §6 set)**
- `record_doctor_attendance(doctorId, attendanceDate, interpretation)` → backend validates the row exists + doctor eligible, sets `CONFIRMED` or `NEEDS_RECEPTIONIST_ACTION`, audits.
- `request_doctor_reply_clarification()` (or reuse `send_approved_message`) → "لم أفهم ردك، هل ستأتي؟"
- Reuse: `handoff_to_receptionist` for ambiguous replies.

**Explicitly NOT agent tools / NOT agent authority**
- Choosing recipients, enrolling/disabling doctors, changing dates, sending check-ins, overriding, editing schedules.

---

## 4. Daily workflow (deterministic)

1. `attendanceDispatch` job fires at `CHECKIN_TIME` (clinic tz). Uses **node-cron** in-process (keeps single-VPS footprint) — but the **DB is the source of truth**: job scans for eligible doctors and upserts `DoctorAttendance`, so it's idempotent and survives restarts.
2. For each: status `CHECKIN_SENT`, send fixed clinic-approved Arabic template via `WhatsAppAdapter.sendText(doctor.whatsappNumber, msg)`, store `checkinMessageId`.
3. Doctor replies → same inbound webhook → normalize → match `remoteJid` to `doctor.whatsappNumber` → attach to today's `DoctorAttendance` (`responseRaw`, `respondedAt`).
4. **Phase 2 path (no AI):** store reply; status → `NEEDS_RECEPTIONIST_ACTION` for staff confirmation (conservative, safe default — no unreliable rule-based Arabic NLP).
5. **Phase 3 path (AI):** backend routes reply + minimal context to OpenClaw → OpenClaw calls `record_doctor_attendance` with interpretation → backend validates + sets `CONFIRMED` / `NEEDS_RECEPTIONIST_ACTION`.
6. `AuditEvent` written at every material transition.

---

## 5. Failure / no-response workflow

- `attendanceNoResponse` job runs every ~15 min: any `DoctorAttendance` still `CHECKIN_SENT` older than `CHECKIN_NO_RESPONSE_WINDOW` → status `NO_RESPONSE` + create `FollowUpTask` (kind `attendance_no_response`) assigned to receptionist + audit.
- If the doctor never replies and never shows: receptionist resolves via override.
- If send fails (adapter error): status stays `CHECKIN_SENT` with failed send captured → retry logic + surface in dashboard; escalate to receptionist after N attempts.

---

## 6. Receptionist workflow

- New **"Today's Attendance"** panel in the dashboard (next to inbox/queue): per-doctor row showing status chip (CHECKIN_SENT / CONFIRMED / NEEDS_RECEPTIONIST_ACTION / NO_RESPONSE), time sent, raw reply.
- Work queue filters: `NEEDS_RECEPTIONIST_ACTION` + `NO_RESPONSE` (reuses the existing follow-up queue, §15).
- **Override:** one button → choose final status (CONFIRMED / ABSENT) + optional reason → sets `overrideBy/At/Reason`, writes audit. Receptionist stays the owner of exceptions (§5 ownership table).
- **Roster management:** add/edit doctor, set WhatsApp number, dates, enable/disable check-in — all from the manager dashboard, no code.

---

## 7. Security considerations

1. **Sender verification:** only a `remoteJid` matching a known `doctor.whatsappNumber` can update attendance — never trust display name; spoofed numbers cannot mark attendance.
2. **Agent scoping:** `record_doctor_attendance` only valid for an existing `DoctorAttendance(doctorId, date)` row; OpenClaw cannot create rows, enroll/disable doctors, or pick recipients.
3. **RBAC:** override + roster management are staff-only (receptionist/manager); agent key can't reach staff APIs.
4. **PII:** doctor WhatsApp numbers stored and handled as PII (already a principle of the system).
5. **Rate limiting:** one check-in per doctor per day enforced by unique constraint + `@fastify/rate-limit`.
6. **Audit:** every transition (send, reply, confirm, no-response, override) is an `AuditEvent`.
7. **Webhook secrets:** same HMAC/secret verification as all other webhooks.

---

## 8. What should be added to the Master Specification

A new section (e.g. "Doctor Daily Attendance Check-in"):
- The workflow (dispatch → reply → interpret → record → no-response → override)
- Status enum and transitions
- Scheduler behavior + configurable settings (time, window, timezone)
- Eligibility rule (backend-owned)
- Ownership rule: **backend picks recipients, AI only interprets replies**
- The 2 new approved OpenClaw tools
- Data-model additions: `Doctor` fields + `DoctorAttendance` entity + `ClinicSetting` + `FollowUpTask.kind`
- Receptionist dashboard panel + override
- Audit requirement
- Rules #1–#10 from your requirements verbatim

## 9. What should NOT be added

- **Not** auto-cancelling/rescheduling a doctor's appointments when absent — only `NEEDS_RECEPTIONIST_ACTION`; human decides (§13, receptionist owns exceptions).
- **Not** clinical/medical reasons for absence (not an EHR).
- **Not** GPS / time-clock / leave-management / attendance analytics (out of scope).
- **Not** any AI authority over recipients, roster, or scheduling.
- **Not** a separate `ClinicDoctor` entity yet (documented as future migration).

## 10. Does it change our stack?

**No.** Same Node.js 22 + TypeScript strict + Fastify + PostgreSQL + Drizzle + Zod + Vitest + Evolution API + Chatwoot. Additions only:
- One dependency: **`node-cron`** (or equivalent) for the in-process scheduler — small, well-established.
- One new domain module: `src/domains/attendance/`.
- `ClinicSetting` config table; timezone handling for `Africa/Tripoli`.

---

## Phase / MVP impact

- **Phase 1:** `Doctor` fields + `DoctorAttendance` + `ClinicSetting` schema/migrations; roster management API.
- **Phase 2:** scheduler jobs + check-in sending via adapter + inbound reply capture + dashboard panel + no-response queue (deterministic, no AI).
- **Phase 3:** `record_doctor_attendance` tool + reply interpretation via OpenClaw.
- **MVP/pilot (Phase 4):** full flow live — the deterministic check-in already cuts receptionist coordination time, directly supporting the §20 KPI "receptionist time spent per inquiry/coordination." AI interpretation completes by pilot since Phase 3 precedes Phase 4.
