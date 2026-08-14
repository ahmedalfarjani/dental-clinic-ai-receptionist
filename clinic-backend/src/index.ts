import { startServer } from "./server.js";

startServer().catch((err: unknown) => {
  console.error("Failed to start clinic-backend:", err);
  process.exit(1);
});