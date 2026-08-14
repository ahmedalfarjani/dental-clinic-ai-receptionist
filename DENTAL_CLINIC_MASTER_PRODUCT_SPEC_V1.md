# Dental Clinic AI Receptionist — Master Product Specification v1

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

### Ownership boundaries

| Component | Owns | Must not own |
|---|---|---|
| WhatsApp adapter | Inbound/outbound messaging and transport events | Appointment truth |
| Clinic backend | Business rules, availability, appointments, reminders, permissions, audit | Free-form language reasoning |
| OpenClaw | Intent understanding, clarification, approved tool selection, response phrasing | Authoritative patient/appointment data |
| Chatwoot | Human inbox, assignment, takeover, staff interaction | Authoritative calendar or appointment state |
| Receptionist | Exceptions, corrections, judgment, escalation | Routine repetitive coordination when automation is reliable |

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

### Explicitly forbidden for the MVP

- broad database access
- shell access
- arbitrary web browsing
- changing clinic policies
- changing doctor schedules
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
```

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
│                         │ AI actions                 │
│                         │ [TAKE OVER]                │
└─────────────────────────┴────────────────────────────┘
```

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

### AI must not

- diagnose
- recommend treatment
- invent schedules
- invent prices
- alter clinic policies
- modify doctor schedules without authorization
- send unapproved mass campaigns
- silently change its own production behavior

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

### Phase 1 — Core infrastructure
- Chatwoot
- Evolution API
- backend
- PostgreSQL
- patient/lead model
- basic inbox integration

### Phase 2 — Booking
- doctors
- services
- availability
- calendar
- appointment transaction
- reminders

### Phase 3 — AI
- restricted OpenClaw
- intent handling
- approved tools
- human handoff
- Arabic response generation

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

**Build a small clinic-owned appointment-operations backend, use Chatwoot for the receptionist inbox, use a tightly restricted OpenClaw agent for WhatsApp conversation orchestration, use Evolution API only for the first controlled pilot, and preserve a clean migration path to Meta WhatsApp Cloud API.**
