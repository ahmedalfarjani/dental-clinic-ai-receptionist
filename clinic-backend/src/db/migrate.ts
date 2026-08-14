import { migrate } from "drizzle-orm/node-postgres/migrator";
import { pathToFileURL } from "node:url";
import { createDb } from "./client.js";
import { loadConfig } from "../config.js";

export async function runMigrations(databaseUrl?: string): Promise<void> {
  const config = loadConfig();
  const { pool, db } = createDb(databaseUrl ?? config.DATABASE_URL);
  try {
    await migrate(db, { migrationsFolder: "./src/db/migrations" });
  } finally {
    await pool.end();
  }
}

const isDirectRun =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  runMigrations().catch((err: unknown) => {
    console.error("Migration failed:", err);
    process.exit(1);
  });
}
