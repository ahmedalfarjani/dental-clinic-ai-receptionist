# Dental Clinic AI Receptionist — Master Product Specification v2

> v2 integrates the approved **Doctor Daily Attendance Check-in** feature (§24) into v1.
> All v1 decisions are preserved unless the new feature creates a real contradiction.

## 1. Product Decision

### Product
A WhatsApp-first AI receptionist and appointment-operations system for Libyan dental clinics.

### Core promise
Turn patient WhatsApp inquiries into verified appointments and organized follow-up, while keeping the human receptionist in control of exceptions.

### What this product is NOT
- Not a generic CRM.
- Not an EHR.
- Not a medical diagnosis or treatment system.
- Not a full ERP/accounting/inventory platform.
- Not an autonomous clinic-management system.

---

## 2. The Core Workflow

```text
Patient
  ↓
WhatsApp inquiry
  ↓
AI understands operational intent
  ↓
Ask only necessary questions
  ↓
Clinic backend checks verified doctor availability
  ↓
Present real available options
  ↓
Patient selects
  ↓
Backend creates/holds appointment transactionally
  ↓
WhatsApp confirmation
  ↓
24h reminder / confirmation request
  ↓
Confirm / Reschedule / No response
  ↓
Receptionist handles exceptions
  ↓
Follow-up task / completed visit
```

### Non-negotiable rule

**AI may understand and communicate. The clinic backend verifies and transacts. The receptionist owns exceptions.**

The AI must never invent:
- doctor availability
- appointment times
- prices
- clinic policies
- medical recommendations

---

## 3. MVP Objective

The first pilot must prove four business outcomes:

1. Faster response to WhatsApp inquiries.
2. Higher inquiry-to-booking completion.
3. Fewer appointment-confirmation failures / no-show exposures.
4. Less receptionist time spent on repetitive coordination.

The MVP should be small enough to deploy in one real clinic and observe with real staff.

---

## 4. Target Users

### Patient
Needs to:
- ask about services
- choose/confirm a doctor where applicable
- select an available appointment
- confirm, cancel, or request rescheduling
- receive reminders
- request a human when needed

### Receptionist
Needs:
- one shared inbox
- patient context
- appointment status
- quick human takeover
- ability to correct or override records
- visibility into pending confirmations and follow-ups

The receptionist must not need to operate OpenClaw, prompts, agents, terminals, or technical tooling.

### Doctor
Needs:
- clear structured availability
- daily appointment visibility
- minimal interruption from repetitive coordination

### Clinic Manager / Owner
Needs:
- visibility into leads
- appointments
- confirmations
- cancellations
- no-response work
- human handoffs
- basic operational KPIs

---

## 5. Recommended Architecture

```text
                     ┌──────────────────┐
                     │ Patient WhatsApp │
                     └────────┬─────────┘
                              │
                    Pilot: Evolution API
                  Production: Meta Cloud API
                              │
                              ▼
                  ┌──────────────────────┐
                  │ WhatsApp Adapter     │
                  │ Normalized Events     │
                  └──────────┬───────────┘
                             │
                             ▼
                  ┌──────────────────────┐
                  │ Clinic Backend       │
                  │ PostgreSQL           │
                  │                      │
                  │ Patients / Leads     │
                  │ Doctors              │
                  │ Availability         │
                  │ Appointments         │
                  │ Follow-ups           │
                  │ Attendance           │
                  │ Audit / Permissions  │
                  └──────┬───────────────┘
                         │
              ┌──────────┴───────────┐
              │                      │
              ▼                      ▼
      Restricted OpenClaw        Chatwoot
      conversation/tool layer    receptionist inbox
              │                      │
              └──────────┬───────────┘
                         ▼
                  Receptionist / Manager
```

### Deterministic Scheduler (v2 addition)

A backend-owned deterministic scheduler drives time-based operations — appointment reminders (§12) and the doctor daily attendance check-in (§24). The scheduler decides **when** an action runs; the backend decides **who** it targets; the WhatsApp adapter decides **how** it is transported.

```text
Scheduler (node-cron, in-process)
  ↓ determines when
Clinic Backend (eligibility rules)
  ↓ determines who
WhatsApp Adapter (sendText / sendMedia)
  ↓ determines how
Doctor / Patient
```

### Ownership boundaries

| Component | Owns | Must not own |
|---|---|---|
| WhatsApp adapter | Inbound/outbound messaging and transport events | Appointment truth |
| Scheduler | When deterministic jobs dispatch (reminders, attendance check-in) | Choosing recipients, business rules |
| Clinic backend | Business rules, availability, appointments, attendance, reminders, permissions, audit | Free-form language reasoning |
| OpenClaw | Intent understanding, clarification, approved tool selection, response phrasing, interpreting doctor attendance replies | Authoritative patient/appointment data; deciding which doctors to contact |
| Chatwoot | Human inbox, assignment, takeover, staff interaction | Authoritative calendar or appointment state |
| Receptionist | Exceptions, corrections, judgment, escalation, manual attendance overrides | Routine repetitive coordination when automation is reliable |

---

## 6. AI Agent Decision

### MVP choice: OpenClaw

OpenClaw is the selected agent layer for the MVP, but it must be **restricted**.

The agent should have only a small approved tool set:

- `get_patient_context`
- `search_approved_services`
- `get_verified_availability`
- `create_or_hold_appointment`
- `request_cancel_or_reschedule`
- `create_follow_up_task`
- `handoff_to_receptionist`
- `send_approved_message`
- `record_doctor_attendance` *(v2 — §24.12)*
- `request_doctor_reply_clarification` *(v2 — §24.12)*

### Explicitly forbidden for the MVP

- broad database access
- shell access
- arbitrary web browsing
- changing clinic policies
- changing doctor schedules
- deciding which doctors receive the attendance check-in
- enrolling / disabling doctors or editing their dates or WhatsApp numbers
- medical diagnosis
- medical treatment recommendations
- autonomous self-modification
- autonomous production learning

### Hermes decision

Hermes remains a valid future research candidate because its memory, skills, and self-improvement capabilities are relevant to longer-term agent development.

However, for the first production-like clinic workflow, predictable behavior and strict control are more important than autonomous self-improvement.

Therefore:

**OpenClaw = MVP agent layer**
**Hermes = future R&D / alternative agent**

---

## 7. Receptionist UI Decision

### MVP choice: Chatwoot + small clinic-context integration

Do not build a complete custom conversation inbox from scratch.

Reuse Chatwoot for:
- shared inbox
- message history
- assignments
- human takeover
- staff collaboration
- conversation context

Add a small clinic-specific context panel showing:
- patient
- lead stage
- service intent
- doctor preference
- appointment status
- booking reference
- last verified availability
- pending task
- AI action history
- takeover / resume controls

Add a clinic-specific **Today's Attendance** panel (v2 — §24.10) showing doctor check-in status and override controls.

### Twinny

Keep Twinny as an alternative to evaluate later, particularly if a managed official-WhatsApp workflow or reduced internal infrastructure burden becomes more valuable than open-source control.

### Fully custom dashboard

Do not build a replacement inbox for the MVP.

Build only clinic-specific functionality that Chatwoot does not provide well enough.

---

## 8. WhatsApp Decision

### Pilot
Use **Evolution API only for a controlled one-clinic pilot**, with:
- a dedicated clinic number
- rate limiting
- monitoring
- manual fallback
- no core business logic tied to Evolution-specific behavior

### Production
Migrate to **Meta WhatsApp Cloud API** before broad commercial rollout.

### Required abstraction

The rest of the system must use a normalized WhatsApp adapter.

Business logic must never depend directly on Evolution API.

The attendance check-in uses the same normalized adapter for sending check-in messages and receiving doctor replies (§24.7).

---

## 9. Core MVP Features

### MUST HAVE

1. Shared WhatsApp inbox.
2. Lead capture and basic pipeline.
3. Patient identity and conversation context.
4. Doctor and service selection where required.
5. Verified doctor availability.
6. Appointment creation with conflict prevention.
7. WhatsApp appointment confirmation.
8. 24-hour appointment reminder / confirmation request.
9. Reschedule / cancellation request handling.
10. Receptionist takeover.
11. Pending-confirmation and no-response work queue.
12. Minimal manager dashboard.
13. Arabic RTL interface.
14. Audit trail for material actions.
15. Doctor daily attendance check-in *(v2 — §24)*.

### SHOULD HAVE AFTER INITIAL VALIDATION

1. Post-treatment operational follow-up.
2. Patient recall / re-engagement.
3. Broader doctor scheduling tools.
4. Basic operational analytics.
5. Voice-note transcription, subject to pilot evidence.

### LATER

1. Multi-clinic tenancy.
2. Advanced marketing automation.
3. Patient portal / mobile app.
4. Deep predictive analytics.
5. Multi-agent workflows.
6. More autonomous agent learning.
7. Clinical record / EHR features.

---

## 10. Voice Notes — Explicit Resolution of the Two Source Documents

The OpenCode document classifies Libyan voice-note transcription as a MUST-HAVE. The Manus review recommends postponing transcription and more complex media processing.

### Master decision

Do **not** make voice transcription a hard dependency of the booking system.

However, because the source document identifies Libyan voice notes as a significant real-world interaction pattern, design the architecture so transcription can be added without redesign.

### Pilot rule

If the clinic confirms that voice notes are a major share of incoming inquiries, enable transcription early.

Otherwise, validate text-based booking first.

This keeps the MVP narrow without ignoring an important local behavior.

---

## 11. Booking Rules

### Availability

Availability comes from structured clinic data:
- doctor
- working hours
- blocked periods
- appointment occupancy
- clinic rules

### Booking

A patient selection is only a request until the backend confirms the transaction.

The backend must:
1. re-check availability
2. prevent duplicate booking
3. create/hold the appointment
4. return a booking reference
5. log the event

If the selected slot became unavailable, the system must return newly verified alternatives.

### Attendance and availability (v2 boundary)

A doctor marked absent via the attendance check-in does **not** automatically modify `DoctorAvailability` or cancel appointments in the MVP. Absence produces `NEEDS_RECEPTIONIST_ACTION`; the receptionist decides whether to adjust availability or appointments manually (§13, §24.8).

---

## 12. Reminder and Follow-up Engine

Reminder logic should be **deterministic**, not dependent on agent memory.

### MVP reminder states

```text
PENDING
  ↓
REMINDER_SENT
  ↓
CONFIRMED
or
RESCHEDULE_REQUESTED
or
NO_RESPONSE
```

### Follow-up

Initial MVP should focus on operational follow-up:
- incomplete booking
- no response
- reschedule needed
- appointment outcome requiring staff action
- attendance no-response *(v2 — §24.8)*
- attendance reply requiring staff action *(v2 — §24.7)*

Post-treatment messages should initially be clinic-approved operational communications only.

Clinical complaints must escalate to staff/doctor and must not trigger AI medical advice.

---

## 13. Human-in-the-Loop Rules

The AI remains autonomous only in the routine path.

Immediate human handoff for:
- medical questions
- urgent symptoms
- complaints
- unclear intent
- repeated misunderstanding
- price/policy exceptions
- booking conflicts
- patient explicitly asks for a person
- any action outside approved tools
- ambiguous or unresolved doctor attendance replies *(v2)*
- any attendance decision requiring judgment (override) *(v2)*

When the receptionist takes over:
- AI pauses
- receptionist replies manually
- receptionist can modify the record
- automation can resume only when explicitly returned to AI

---

## 14. Data Model — MVP

Minimum entities:

```text
Clinic
User
Patient
Lead
Doctor
Service
DoctorAvailability
Appointment
Conversation
ConversationEvent
FollowUpTask
Reminder
AuditEvent
DoctorAttendance        (v2)
ClinicSetting           (v2)
```

### Doctor (v2 additions)

```text
clinicId                  FK to Clinic (membership)
whatsappNumber            text, unique (sender matching)
active                    boolean (master on/off)
attendanceCheckinEnabled  boolean (per-doctor opt-out)
startDate                 date, nullable (membership start)
endDate                   date, nullable (membership end; null = ongoing)
```

### DoctorAttendance (v2)

Daily, per-doctor, auditable record. Unique constraint `(doctorId, attendanceDate)`.

```text
id                PK
clinicId          FK
doctorId          FK
attendanceDate    date
status            enum: PENDING | CHECKIN_SENT | CONFIRMED |
                        NEEDS_RECEPTIONIST_ACTION | NO_RESPONSE
checkinMessageId  text (threading)
sentAt            timestamp
respondedAt       timestamp
responseRaw       text (raw doctor reply)
overrideBy        FK User, nullable
overrideAt        timestamp, nullable
overrideReason    text, nullable
createdAt, updatedAt
```

### ClinicSetting (v2)

Small key/value table, changeable from the dashboard without code.

```text
CHECKIN_TIME               default 07:00
CHECKIN_NO_RESPONSE_WINDOW default 120 minutes
CLINIC_TIMEZONE            default Africa/Tripoli
```

### FollowUpTask (v2)

Add a `kind` discriminator:
`incomplete_booking | no_response | reschedule_needed | outcome_requires_action | attendance_no_response | attendance_reply_needs_action`.

### Important

The database should remain operational and lightweight.

Do not evolve it into an EHR.

---

## 15. Receptionist Dashboard — MVP

### Main screen

```text
┌──────────────────────────────────────────────────────┐
│ WhatsApp Inbox          │ Clinic Context             │
├─────────────────────────┼────────────────────────────┤
│ New Leads               │ Patient                    │
│ Active Conversations    │ Service                    │
│ Pending Confirmations   │ Doctor                     │
│ Follow-ups              │ Appointment                │
│ Needs Human             │ Booking Ref                │
│ Today's Attendance      │ AI actions                 │
│                         │ [TAKE OVER]                │
└─────────────────────────┴────────────────────────────┘
```

### Today's Attendance panel (v2 — §24.10)

- Per-doctor row for today: status chip (CHECKIN_SENT / CONFIRMED / NEEDS_RECEPTIONIST_ACTION / NO_RESPONSE), time sent, raw reply.
- Work-queue filters: `NEEDS_RECEPTIONIST_ACTION` and `NO_RESPONSE`.
- One-click override with optional reason.
- Roster management (add/edit doctor, WhatsApp number, dates, enable/disable check-in) from the manager view.

The receptionist should be able to act without opening a separate AI console.

---

## 16. Manager / Owner View

Keep this minimal during MVP.

Metrics:
- new inquiries
- booked appointments
- booking conversion
- pending confirmations
- cancellations / reschedules
- no-response cases
- receptionist handoffs
- average response time
- attendance confirmation rate *(v2 — §24.14)*
- attendance no-response backlog *(v2 — §24.14)*

Do not build advanced BI initially.

---

## 17. AI Responsibilities

### AI may

- understand Arabic / English operational requests
- ask clarification questions
- identify service intent
- capture doctor preference
- present backend-returned options
- phrase approved messages
- initiate approved tool calls
- detect when human intervention is required
- create follow-up tasks
- interpret a doctor's attendance reply into `CONFIRMED` or `NEEDS_RECEPTIONIST_ACTION` via `record_doctor_attendance` *(v2)*

### AI must not

- diagnose
- recommend treatment
- invent schedules
- invent prices
- alter clinic policies
- modify doctor schedules without authorization
- send unapproved mass campaigns
- silently change its own production behavior
- decide which doctors receive the attendance check-in *(v2)*
- enroll / disable doctors or edit their dates or WhatsApp numbers *(v2)*
- override attendance records *(v2)*

---

## 18. Development Strategy

### Phase 0 — Product validation
Confirm with the clinic:
- actual WhatsApp workflow
- actual doctor availability process
- current booking method
- actual no-show problem
- frequency of voice notes
- receptionist workflow
- whether doctors can maintain availability themselves
- whether daily attendance check-in is a desired operational routine *(v2)*

### Phase 1 — Core infrastructure
- Chatwoot
- Evolution API
- backend
- PostgreSQL
- patient/lead model
- basic inbox integration
- `Doctor` attendance fields + `DoctorAttendance` + `ClinicSetting` schema/migrations *(v2)*
- roster management APIs *(v2)*

### Phase 2 — Booking
- doctors
- services
- availability
- calendar
- appointment transaction
- reminders
- attendance scheduler (dispatch + no-response jobs) *(v2)*
- check-in sending via adapter + inbound reply capture *(v2)*
- Today's Attendance dashboard panel + override *(v2)*

### Phase 3 — AI
- restricted OpenClaw
- intent handling
- approved tools
- human handoff
- Arabic response generation
- `record_doctor_attendance` + `request_doctor_reply_clarification` tools *(v2)*
- AI interpretation of doctor attendance replies *(v2)*

### Phase 4 — Pilot
- one clinic
- one number
- limited services/doctors
- daily review
- measure outcomes

### Phase 5 — Production readiness
- Meta Cloud API
- monitoring
- backups
- security review
- rollback plan
- standardized onboarding

---

## 19. Ten-Minute Demo

The demo should tell one complete story.

1. Patient sends WhatsApp inquiry.
2. AI identifies booking intent.
3. AI asks the minimum required question.
4. Backend provides verified doctors/times.
5. Patient selects.
6. Appointment is created.
7. Confirmation is sent.
8. Reminder is triggered.
9. Patient asks to reschedule.
10. Receptionist sees the case and takes over.
11. Manager sees the booking and exception in the dashboard.

The strongest demo should include one failure case:
- selected slot becomes unavailable
- system refuses to invent a replacement
- backend returns new verified slots
- receptionist can intervene

### Optional v2 demo segment

- Doctor receives the daily attendance check-in.
- Doctor replies.
- OpenClaw interprets the reply.
- Backend records `CONFIRMED` / `NEEDS_RECEPTIONIST_ACTION`.
- Receptionist sees the attendance panel and overrides if needed.

---

## 20. Product Success Metrics

For the pilot, measure:

- median response time
- inquiry-to-booking conversion
- confirmed-appointment rate
- reschedule resolution rate
- no-response backlog
- human handoff rate
- duplicate/conflicting booking count
- receptionist time spent per inquiry
- system availability / WhatsApp connection uptime
- attendance confirmation rate *(v2)*
- attendance no-response backlog *(v2)*

Do not optimize for "AI automation percentage" as the primary KPI.

---

## 21. Final Product Positioning

Do not sell:

> "AI chatbot for dental clinics."

Sell:

> **"An AI receptionist and WhatsApp appointment system that helps dental clinics capture more inquiries, fill appointment slots, reduce missed confirmations, and gives receptionists one place to control everything."**

The AI is an implementation detail.

The business value is:
**more organized bookings + fewer lost leads + less receptionist workload.**

---

## 22. Final Technical Decision

### Pilot

```text
WhatsApp
  ↓
Evolution API
  ↓
Clinic Backend
  ↓
OpenClaw (restricted)
  ↓
Chatwoot
  ↓
Receptionist
```

Scheduler (in-process, deterministic) drives reminders and attendance check-in dispatch.

### Production

```text
WhatsApp
  ↓
Meta WhatsApp Cloud API
  ↓
same WhatsApp adapter
  ↓
Clinic Backend
  ↓
OpenClaw (restricted)
  ↓
Chatwoot
  ↓
Receptionist
```

### Future R&D

```text
Hermes
  ↓
Evaluate memory / skills / learning
  ↓
Only introduce capabilities that pass product safety and reliability tests
```

---

## 23. One-Sentence Decision

**Build a small clinic-owned appointment-operations backend, use Chatwoot for the receptionist inbox, use a tightly restricted OpenClaw agent for WhatsApp conversation orchestration, use Evolution API only for the first controlled pilot, preserve a clean migration path to Meta WhatsApp Cloud API, and add a deterministic daily doctor attendance check-in so the backend verifies attendance while the receptionist keeps control of exceptions.**

---

## 24. Doctor Daily Attendance Check-in (v2)

### 24.1 Purpose

Every day at a configurable time (initially 07:00, clinic timezone `Africa/Tripoli`), the system identifies doctors actively working at the clinic on that day and sends each a WhatsApp message asking whether they will attend that day.

This is a deterministic operational routine that reduces receptionist coordination time and no-show exposure.

### 24.2 Ownership boundaries

| Concern | Owner |
|---|---|
| WHO receives the check-in | Clinic Backend (eligibility rules) |
| WHEN it is dispatched | Scheduler |
| HOW the message is transported | WhatsApp Adapter (normalized) |
| WHAT a doctor's reply means | OpenClaw (interprets only; Phase 3) |
| Exceptions, overrides, final judgment | Receptionist |

**OpenClaw must not independently decide which doctors to contact.**

### 24.3 Configurable settings (ClinicSetting)

Stored in `ClinicSetting`, changeable from the manager dashboard without code.

- `CHECKIN_TIME` — default `07:00`
- `CHECKIN_NO_RESPONSE_WINDOW` — default `120` minutes
- `CLINIC_TIMEZONE` — default `Africa/Tripoli`

All attendance timestamps and date bucketing follow `CLINIC_TIMEZONE`.

### 24.4 Doctor eligibility rules

A doctor is eligible for today's check-in when **all** hold (backend-computed only):

```text
active = true
AND attendanceCheckinEnabled = true
AND clinicId = current clinic
AND startDate <= today
AND (endDate IS NULL OR endDate >= today)
```

A doctor joining later gets a `startDate`; a doctor leaving is given an `endDate` or `active = false` — they automatically drop out of eligibility with **no code change**.

### 24.5 Doctor fields (added)

`clinicId`, `whatsappNumber`, `active`, `attendanceCheckinEnabled`, `startDate`, `endDate`.

### 24.6 Entities (added)

- `DoctorAttendance` — daily per-doctor record; unique `(doctorId, attendanceDate)`.
- `ClinicSetting` — key/value clinic configuration.
- `FollowUpTask.kind` — discriminator including `attendance_no_response` and `attendance_reply_needs_action`.

### 24.7 Attendance status lifecycle

```text
PENDING
  ↓ (dispatch)
CHECKIN_SENT
  ↓
CONFIRMED
or
NEEDS_RECEPTIONIST_ACTION
or
NO_RESPONSE
```

- `PENDING` → created before dispatch.
- `CHECKIN_SENT` → message delivered via adapter; `checkinMessageId` stored.
- `CONFIRMED` / `NEEDS_RECEPTIONIST_ACTION` → set from a doctor reply.
- `NO_RESPONSE` → set by the no-response job.
- Override may set the final status at any point.

### 24.8 Daily workflow

1. At `CHECKIN_TIME`, the scheduler runs `attendanceDispatch`.
2. The backend computes today's eligible doctors.
3. For each, the backend upserts a `DoctorAttendance` row (idempotent) and sends the clinic-approved Arabic template via `WhatsAppAdapter.sendText(doctor.whatsappNumber, msg)`; status → `CHECKIN_SENT`.
4. A doctor replies through the same inbound webhook path.
5. The adapter normalizes the event; the backend matches `remoteJid` to `doctor.whatsappNumber`.
6. The reply is attached to today's `DoctorAttendance` (`responseRaw`, `respondedAt`).
7. **Phase 2 (no AI):** the raw reply is recorded and status → `NEEDS_RECEPTIONIST_ACTION` for staff confirmation.
8. **Phase 3 (AI):** the backend routes the reply to OpenClaw, which interprets it and calls `record_doctor_attendance` → `CONFIRMED` or `NEEDS_RECEPTIONIST_ACTION` (backend validates the row exists and the doctor is eligible).
9. Every transition is written to `AuditEvent`.

### 24.9 No-response workflow

- A periodic job (`attendanceNoResponse`, e.g. every 15 minutes) finds any `DoctorAttendance` still `CHECKIN_SENT` older than `CHECKIN_NO_RESPONSE_WINDOW`.
- Status → `NO_RESPONSE`; a `FollowUpTask` (kind `attendance_no_response`) is created for the receptionist; an `AuditEvent` is written.

### 24.10 Failed-message handling

- If sending fails, the row remains `CHECKIN_SENT` with the failure captured.
- The system retries; after N failed attempts it surfaces the case in the dashboard and escalates to the receptionist.
- No attendance status is fabricated from a failed send.

### 24.11 Receptionist attendance dashboard

- A **Today's Attendance** panel lists each eligible doctor with a status chip, send time, and raw reply.
- Work-queue filters expose `NEEDS_RECEPTIONIST_ACTION` and `NO_RESPONSE`.
- Roster management (add/edit doctor, WhatsApp number, dates, enable/disable check-in) is available from the dashboard without code.

### 24.12 Manual attendance override

- Staff (receptionist/manager) may override attendance to a final status via `POST /api/v1/attendance/:id/override` with an optional reason.
- Override sets `overrideBy`, `overrideAt`, `overrideReason`, writes an `AuditEvent`.
- OpenClaw cannot override attendance.

### 24.13 Approved OpenClaw attendance tools

Added to the §6 approved tool set:

- `record_doctor_attendance(doctorId, attendanceDate, interpretation)` → backend validates the row exists + doctor eligibility, sets `CONFIRMED` or `NEEDS_RECEPTIONIST_ACTION`, audits.
- `request_doctor_reply_clarification()` → asks the doctor to clarify an ambiguous reply (or reuse `send_approved_message`).
- Reuse `handoff_to_receptionist` for ambiguous or escalated replies.

Explicitly **not** agent tools: choosing recipients, enrolling/disabling doctors, editing dates/numbers, sending check-ins, overriding.

### 24.14 Security / sender verification

1. Only a `remoteJid` matching a known `doctor.whatsappNumber` can update a `DoctorAttendance` row — display names are never trusted.
2. `record_doctor_attendance` is valid only for an existing `(doctorId, attendanceDate)` row.
3. Override and roster management are staff-only (RBAC); the agent key cannot reach staff APIs.
4. Doctor WhatsApp numbers are treated as PII.
5. One check-in per doctor per day enforced by the unique constraint plus rate limiting.
6. Webhook endpoints verify shared secrets / HMAC as with all other webhooks.

### 24.15 Audit trail

Every material attendance transition — dispatch, reply, confirm, no-response, override — writes an `AuditEvent` with actor, action, entity, before/after, and timestamp.

### 24.16 Phase impact

- **Phase 1:** `Doctor` fields, `DoctorAttendance`, `ClinicSetting` schema and migrations; roster management APIs.
- **Phase 2:** scheduler jobs (dispatch + no-response), check-in sending via the adapter, inbound reply capture, dashboard panel, override, no-response queue (deterministic, no AI).
- **Phase 3:** `record_doctor_attendance` and `request_doctor_reply_clarification` tools; AI interpretation of doctor replies.
- **MVP/pilot:** the deterministic check-in is live; AI interpretation completes by pilot since Phase 3 precedes Phase 4.

### 24.17 Non-negotiables

- A doctor marked absent does **not** auto-cancel or auto-reschedule appointments (receptionist decides, §13).
- No clinical/medical reasons for absence are stored or interpreted as medical data.
- No GPS / time-clock / leave-management / attendance analytics in the MVP.
- The backend decides recipients; the AI only interprets replies.
- Attendance records are always auditable.
