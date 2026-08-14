import { describe, expect, it } from "vitest";
import { buildApp } from "../../src/app.js";
import type { AppConfig } from "../../src/config.js";

function testConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    NODE_ENV: "test",
    HOST: "127.0.0.1",
    PORT: 0,
    LOG_LEVEL: "silent",
    DATABASE_URL: "postgres://clinic:clinic@localhost:5432/clinic_test",
    CLINIC_TIMEZONE: "Africa/Tripoli",
    ...overrides,
  };
}

describe("buildApp", () => {
  it("GET /health returns ok with timezone", async () => {
    const app = buildApp({ config: testConfig() });
    const res = await app.inject({ method: "GET", url: "/health" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      status: "ok",
      service: "clinic-backend",
      timezone: "Africa/Tripoli",
    });
    await app.close();
  });

  it("returns 404 for unknown routes", async () => {
    const app = buildApp({ config: testConfig() });
    const res = await app.inject({ method: "GET", url: "/does-not-exist" });
    expect(res.statusCode).toBe(404);
    await app.close();
  });
});