import { describe, expect, it } from "vitest";
import * as schema from "../../src/db/schema.js";

describe("schema (§14 entities)", () => {
  const entityTableNames = [
    "appointment",
    "audit_event",
    "clinic",
    "clinic_setting",
    "conversation",
    "conversation_event",
    "doctor",
    "doctor_attendance",
    "doctor_availability",
    "follow_up_task",
    "lead",
    "patient",
    "reminder",
    "service",
    "user",
  ];

  it("declares all §14 entities", () => {
    const exports = Object.keys(schema);
    for (const name of entityTableNames) {
      const camel = name.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
      expect(exports).toContain(`${camel}Table`);
    }
  });

  it("declares the Doctor v2 attendance fields", () => {
    const doctor = schema.doctorTable;
    expect(doctor).toBeDefined();
    const cols = new Set(
      Object.entries(doctor).map(([key, value]) =>
        typeof value === "object" && value !== null && "name" in value
          ? String((value as { name: unknown }).name)
          : key,
      ),
    );
    for (const col of [
      "clinic_id",
      "whatsapp_number",
      "active",
      "attendance_checkin_enabled",
      "start_date",
      "end_date",
    ]) {
      expect(cols.has(col)).toBe(true);
    }
  });

  it("declares DoctorAttendance fields and status lifecycle values", () => {
    const attendance = schema.doctorAttendanceTable;
    expect(attendance).toBeDefined();
    const cols = new Set(
      Object.entries(attendance).map(([key, value]) =>
        typeof value === "object" && value !== null && "name" in value
          ? String((value as { name: unknown }).name)
          : key,
      ),
    );
    for (const col of [
      "doctor_id",
      "attendance_date",
      "status",
      "checkin_message_id",
      "sent_at",
      "responded_at",
      "response_raw",
      "override_by",
      "override_at",
      "override_reason",
    ]) {
      expect(cols.has(col)).toBe(true);
    }
  });

  it("declares FollowUpTask kind discriminator values", () => {
    expect(schema.followUpKindEnum.enumValues).toEqual([
      "incomplete_booking",
      "no_response",
      "reschedule_needed",
      "outcome_requires_action",
      "attendance_no_response",
      "attendance_reply_needs_action",
    ]);
  });

  it("declares ClinicSetting key/value table", () => {
    expect(schema.clinicSettingTable).toBeDefined();
    const cols = new Set(
      Object.entries(schema.clinicSettingTable).map(([key, value]) =>
        typeof value === "object" && value !== null && "name" in value
          ? String((value as { name: unknown }).name)
          : key,
      ),
    );
    expect(cols.has("clinic_id")).toBe(true);
    expect(cols.has("key")).toBe(true);
    expect(cols.has("value")).toBe(true);
  });
});
