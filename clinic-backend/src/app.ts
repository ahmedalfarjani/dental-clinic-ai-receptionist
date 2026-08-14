import Fastify, { type FastifyInstance } from "fastify";
import type { AppConfig } from "./config.js";
import { errorHandlerPlugin } from "./plugins/error-handler.js";

export interface BuildAppOptions {
  config: AppConfig;
}

export function buildApp({ config }: BuildAppOptions): FastifyInstance {
  const app = Fastify({
    logger: {
      level: config.LOG_LEVEL,
      base: { service: "clinic-backend" },
    },
  });

  void app.register(errorHandlerPlugin);

  app.get("/health", async () => ({
    status: "ok",
    service: "clinic-backend",
    timezone: config.CLINIC_TIMEZONE,
  }));

  return app;
}