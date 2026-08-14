import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", [
  "receptionist",
  "doctor",
  "manager",
]);

export const leadStageEnum = pgEnum("lead_stage", [
  "new",
  "qualified",
  "booked",
  "converted",
  "lost",
]);

export const appointmentStatusEnum = pgEnum("appointment_status", [
  "PENDING",
  "CONFIRMED",
  "CANCELLED",
  "RESCHEDULED",
  "COMPLETED",
]);

export const conversationStatusEnum = pgEnum("conversation_status", [
  "OPEN",
  "PAUSED",
  "CLOSED",
]);

export const aiStatusEnum = pgEnum("ai_status", ["AI_ACTIVE", "AI_PAUSED"]);

export const conversationEventTypeEnum = pgEnum("conversation_event_type", [
  "INBOUND",
  "OUTBOUND",
  "TAKEOVER",
  "RESUME",
  "SYSTEM",
  "HANDOFF",
]);

export const followUpKindEnum = pgEnum("follow_up_kind", [
  "incomplete_booking",
  "no_response",
  "reschedule_needed",
  "outcome_requires_action",
  "attendance_no_response",
  "attendance_reply_needs_action",
]);

export const followUpStatusEnum = pgEnum("follow_up_status", [
  "OPEN",
  "IN_PROGRESS",
  "DONE",
  "CANCELLED",
]);

export const reminderStatusEnum = pgEnum("reminder_status", [
  "PENDING",
  "REMINDER_SENT",
  "CONFIRMED",
  "RESCHEDULE_REQUESTED",
  "NO_RESPONSE",
]);

export const attendanceStatusEnum = pgEnum("attendance_status", [
  "PENDING",
  "CHECKIN_SENT",
  "CONFIRMED",
  "NEEDS_RECEPTIONIST_ACTION",
  "NO_RESPONSE",
]);

export const clinicTable = pgTable(
  "clinic",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    whatsappNumber: text("whatsapp_number"),
    timezone: text("timezone").notNull().default("Africa/Tripoli"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("clinic_whatsapp_number_idx").on(t.whatsappNumber)],
);

export const userTable = pgTable(
  "user",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinicTable.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    role: userRoleEnum("role").notNull(),
    whatsappNumber: text("whatsapp_number"),
    passwordHash: text("password_hash"),
    apiKeyHash: text("api_key_hash"),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("user_whatsapp_number_unique").on(t.whatsappNumber),
    uniqueIndex("user_api_key_hash_unique").on(t.apiKeyHash),
    index("user_clinic_id_idx").on(t.clinicId),
  ],
);

export const patientTable = pgTable(
  "patient",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinicTable.id, { onDelete: "cascade" }),
    name: text("name"),
    whatsappNumber: text("whatsapp_number").notNull(),
    email: text("email"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("patient_clinic_whatsapp_unique").on(
      t.clinicId,
      t.whatsappNumber,
    ),
  ],
);

export const leadTable = pgTable(
  "lead",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinicTable.id, { onDelete: "cascade" }),
    patientId: uuid("patient_id").references(() => patientTable.id, {
      onDelete: "set null",
    }),
    whatsappNumber: text("whatsapp_number").notNull(),
    stage: leadStageEnum("stage").notNull().default("new"),
    serviceIntent: text("service_intent"),
    doctorPreferenceId: uuid("doctor_preference_id"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("lead_clinic_id_idx").on(t.clinicId),
    index("lead_whatsapp_number_idx").on(t.whatsappNumber),
    index("lead_stage_idx").on(t.stage),
  ],
);

export const doctorTable = pgTable(
  "doctor",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinicTable.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => userTable.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    specialty: text("specialty"),
    whatsappNumber: text("whatsapp_number").notNull(),
    active: boolean("active").notNull().default(true),
    attendanceCheckinEnabled: boolean("attendance_checkin_enabled")
      .notNull()
      .default(true),
    startDate: date("start_date", { mode: "string" }),
    endDate: date("end_date", { mode: "string" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("doctor_whatsapp_number_unique").on(t.whatsappNumber),
    uniqueIndex("doctor_user_id_unique").on(t.userId),
    index("doctor_clinic_id_idx").on(t.clinicId),
    index("doctor_active_idx").on(t.active),
  ],
);

export const serviceTable = pgTable(
  "service",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinicTable.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    price: numeric("price", { precision: 10, scale: 2 }),
    durationMinutes: integer("duration_minutes"),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("service_clinic_id_idx").on(t.clinicId)],
);

export const doctorAvailabilityTable = pgTable(
  "doctor_availability",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinicTable.id, { onDelete: "cascade" }),
    doctorId: uuid("doctor_id")
      .notNull()
      .references(() => doctorTable.id, { onDelete: "cascade" }),
    dayOfWeek: integer("day_of_week"),
    startTime: time("start_time", { withTimezone: false }).notNull(),
    endTime: time("end_time", { withTimezone: false }).notNull(),
    date: date("date", { mode: "string" }),
    isBlocked: boolean("is_blocked").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("doctor_availability_clinic_id_idx").on(t.clinicId),
    index("doctor_availability_doctor_id_idx").on(t.doctorId),
    index("doctor_availability_date_idx").on(t.date),
  ],
);

export const conversationTable = pgTable(
  "conversation",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinicTable.id, { onDelete: "cascade" }),
    patientId: uuid("patient_id").references(() => patientTable.id, {
      onDelete: "set null",
    }),
    leadId: uuid("lead_id").references(() => leadTable.id, {
      onDelete: "set null",
    }),
    whatsappJid: text("whatsapp_jid").notNull(),
    status: conversationStatusEnum("status").notNull().default("OPEN"),
    aiStatus: aiStatusEnum("ai_status").notNull().default("AI_ACTIVE"),
    assignedToUserId: uuid("assigned_to_user_id").references(() => userTable.id, {
      onDelete: "set null",
    }),
    channel: text("channel").notNull().default("whatsapp"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("conversation_clinic_id_idx").on(t.clinicId),
    index("conversation_whatsapp_jid_idx").on(t.whatsappJid),
    index("conversation_status_idx").on(t.status),
    index("conversation_ai_status_idx").on(t.aiStatus),
  ],
);

export const conversationEventTable = pgTable(
  "conversation_event",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversationTable.id, { onDelete: "cascade" }),
    type: conversationEventTypeEnum("type").notNull(),
    whatsappMessageId: text("whatsapp_message_id"),
    senderJid: text("sender_jid"),
    body: text("body"),
    mediaType: text("media_type"),
    payload: jsonb("payload"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("conversation_event_conversation_id_idx").on(t.conversationId),
  ],
);

export const appointmentTable = pgTable(
  "appointment",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinicTable.id, { onDelete: "cascade" }),
    patientId: uuid("patient_id")
      .notNull()
      .references(() => patientTable.id, { onDelete: "cascade" }),
    doctorId: uuid("doctor_id")
      .notNull()
      .references(() => doctorTable.id, { onDelete: "cascade" }),
    serviceId: uuid("service_id").references(() => serviceTable.id, {
      onDelete: "set null",
    }),
    conversationId: uuid("conversation_id").references(() => conversationTable.id, {
      onDelete: "set null",
    }),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    status: appointmentStatusEnum("status").notNull().default("PENDING"),
    bookingRef: text("booking_ref").notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("appointment_booking_ref_unique").on(t.bookingRef),
    index("appointment_clinic_id_idx").on(t.clinicId),
    index("appointment_doctor_starts_at_idx").on(t.doctorId, t.startsAt),
    index("appointment_patient_id_idx").on(t.patientId),
    index("appointment_status_idx").on(t.status),
  ],
);

export const reminderTable = pgTable(
  "reminder",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinicTable.id, { onDelete: "cascade" }),
    appointmentId: uuid("appointment_id")
      .notNull()
      .references(() => appointmentTable.id, { onDelete: "cascade" }),
    scheduledFor: timestamp("scheduled_for", { withTimezone: true }).notNull(),
    status: reminderStatusEnum("status").notNull().default("PENDING"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    messageId: text("message_id"),
    responseRaw: text("response_raw"),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("reminder_clinic_id_idx").on(t.clinicId),
    index("reminder_appointment_id_idx").on(t.appointmentId),
    index("reminder_status_idx").on(t.status),
    index("reminder_scheduled_for_idx").on(t.scheduledFor),
  ],
);

export const followUpTaskTable = pgTable(
  "follow_up_task",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinicTable.id, { onDelete: "cascade" }),
    kind: followUpKindEnum("kind").notNull(),
    status: followUpStatusEnum("status").notNull().default("OPEN"),
    patientId: uuid("patient_id").references(() => patientTable.id, {
      onDelete: "set null",
    }),
    appointmentId: uuid("appointment_id").references(() => appointmentTable.id, {
      onDelete: "set null",
    }),
    doctorAttendanceId: uuid("doctor_attendance_id").references(
      () => doctorAttendanceTable.id,
      { onDelete: "set null" },
    ),
    conversationId: uuid("conversation_id").references(() => conversationTable.id, {
      onDelete: "set null",
    }),
    assignedToUserId: uuid("assigned_to_user_id").references(() => userTable.id, {
      onDelete: "set null",
    }),
    dueAt: timestamp("due_at", { withTimezone: true }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("follow_up_task_clinic_id_idx").on(t.clinicId),
    index("follow_up_task_kind_idx").on(t.kind),
    index("follow_up_task_status_idx").on(t.status),
    index("follow_up_task_due_at_idx").on(t.dueAt),
  ],
);

export const auditEventTable = pgTable(
  "audit_event",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinicTable.id, { onDelete: "cascade" }),
    actorUserId: uuid("actor_user_id").references(() => userTable.id, {
      onDelete: "set null",
    }),
    actorType: text("actor_type").notNull(),
    action: text("action").notNull(),
    entity: text("entity").notNull(),
    entityId: text("entity_id"),
    before: jsonb("before"),
    after: jsonb("after"),
    metadata: jsonb("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("audit_event_clinic_id_idx").on(t.clinicId),
    index("audit_event_entity_idx").on(t.entity, t.entityId),
    index("audit_event_action_idx").on(t.action),
    index("audit_event_created_at_idx").on(t.createdAt),
  ],
);

export const doctorAttendanceTable = pgTable(
  "doctor_attendance",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinicTable.id, { onDelete: "cascade" }),
    doctorId: uuid("doctor_id")
      .notNull()
      .references(() => doctorTable.id, { onDelete: "cascade" }),
    attendanceDate: date("attendance_date", { mode: "string" }).notNull(),
    status: attendanceStatusEnum("status").notNull().default("PENDING"),
    checkinMessageId: text("checkin_message_id"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
    responseRaw: text("response_raw"),
    overrideBy: uuid("override_by").references(() => userTable.id, {
      onDelete: "set null",
    }),
    overrideAt: timestamp("override_at", { withTimezone: true }),
    overrideReason: text("override_reason"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("doctor_attendance_doctor_date_unique").on(
      t.doctorId,
      t.attendanceDate,
    ),
    index("doctor_attendance_clinic_id_idx").on(t.clinicId),
    index("doctor_attendance_status_idx").on(t.status),
    index("doctor_attendance_date_idx").on(t.attendanceDate),
  ],
);

export const clinicSettingTable = pgTable(
  "clinic_setting",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clinicId: uuid("clinic_id")
      .notNull()
      .references(() => clinicTable.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    value: jsonb("value").notNull(),
    updatedByUserId: uuid("updated_by_user_id").references(() => userTable.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("clinic_setting_clinic_key_unique").on(t.clinicId, t.key)],
);
