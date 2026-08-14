import { describe, expect, it } from "vitest";
import { loadConfig } from "../../src/config.js";

describe("loadConfig", () => {
  it("parses a valid environment with defaults", () => {
    const config = loadConfig({
      DATABASE_URL: "postgres://clinic:clinic@localhost:5432/clinic_test",
    });
    expect(config.NODE_ENV).toBe("development");
    expect(config.HOST).toBe("0.0.0.0");
    expect(config.PORT).toBe(3000);
    expect(config.LOG_LEVEL).toBe("info");
    expect(config.CLINIC_TIMEZONE).toBe("Africa/Tripoli");
  });

  it("throws when DATABASE_URL is missing", () => {
    expect(() => loadConfig({})).toThrow(/DATABASE_URL/);
  });

  it("rejects an invalid NODE_ENV", () => {
    expect(() =>
      loadConfig({
        DATABASE_URL: "postgres://x",
        NODE_ENV: "staging",
      }),
    ).toThrow(/Invalid environment configuration/);
  });

  it("rejects a non-positive PORT", () => {
    expect(() =>
      loadConfig({
        DATABASE_URL: "postgres://x",
        PORT: "-5",
      }),
    ).toThrow(/Invalid environment configuration/);
  });
});