import { buildApp } from "./app.js";
import { loadConfig } from "./config.js";

export async function startServer(): Promise<void> {
  const config = loadConfig();
  const app = buildApp({ config });
  const address = await app.listen({ host: config.HOST, port: config.PORT });
  app.log.info(`clinic-backend listening at ${address}`);
}