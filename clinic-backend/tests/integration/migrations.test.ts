import { afterAll, beforeAll, describe, expect, it } from "vitest";
import pg from "pg";
import { runMigrations } from "../../src/db/migrate.js";
import { createDb } from "../../src/db/client.js";

const TEST_DB_URL =
  process.env.TEST_DATABASE_URL ??
  "postgres://clinic:clinic@localhost:5432/clinic_test";

const expectedTables = [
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

const expectedEnumTypes = [
  "appointment_status",
  "attendance_status",
  "follow_up_kind",
  "follow_up_status",
  "lead_stage",
  "reminder_status",
  "user_role",
  "ai_status",
  "conversation_status",
  "conversation_event_type",
];

describe("database migrations", () => {
  let pool: pg.Pool;
  let available = true;

  beforeAll(async () => {
    pool = new pg.Pool({
      connectionString: TEST_DB_URL,
      connectionTimeoutMillis: 5000,
    });
    try {
      await pool.query("SELECT 1");
    } catch {
      available = false;
    }
    if (available) {
      process.env.DATABASE_URL = TEST_DB_URL;
      await runMigrations(TEST_DB_URL);
    }
  });

  afterAll(async () => {
    if (pool) {
      await pool.end().catch(() => undefined);
    }
  });

  it.skipIf(!available)("applies cleanly and is idempotent", async () => {
    await expect(runMigrations(TEST_DB_URL)).resolves.toBeUndefined();
  });

  it.skipIf(!available)("creates all §14 tables", async () => {
    const res = await pool.query<{ tablename: string }>(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public'`,
    );
    const tables = res.rows.map((r) => r.tablename).sort();
    expect(tables).toEqual([...expectedTables].sort());
  });

  it.skipIf(!available)("creates the required enum types", async () => {
    const res = await pool.query<{ typname: string }>(
      `SELECT typname FROM pg_type WHERE typname = ANY($1)`,
      [expectedEnumTypes],
    );
    const found = res.rows.map((r) => r.typname).sort();
    expect(found).toEqual([...expectedEnumTypes].sort());
  });

  it.skipIf(!available)("enforces doctor attendance uniqueness", async () => {
    const res = await pool.query<{ indexname: string }>(
      `SELECT indexname FROM pg_indexes
       WHERE tablename = 'doctor_attendance' AND indexname = 'doctor_attendance_doctor_date_unique'`,
    );
    expect(res.rowCount).toBe(1);
  });

  it.skipIf(!available)("enforces doctor whatsapp number uniqueness", async () => {
    const res = await pool.query<{ indexname: string }>(
      `SELECT indexname FROM pg_indexes
       WHERE tablename = 'doctor' AND indexname = 'doctor_whatsapp_number_unique'`,
    );
    expect(res.rowCount).toBe(1);
  });
});
