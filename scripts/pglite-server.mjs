import path from "path";
import fs from "fs";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

process.on("uncaughtException", (err) => {
  if (err && (err.code === "ECONNRESET" || err.code === "EPIPE" || err.code === "ERR_STREAM_WRITE_AFTER_END")) {
    return;
  }
  console.error("[PROPWISE DB] Uncaught error:", err);
});

process.on("unhandledRejection", (reason) => {
  console.error("[PROPWISE DB] Unhandled rejection (kept alive):", reason);
});

async function main() {
  const dataDir = path.resolve(process.cwd(), ".pglite-data");
  fs.mkdirSync(dataDir, { recursive: true });

  const pidFile = path.join(dataDir, "postmaster.pid");
  if (fs.existsSync(pidFile)) {
    try {
      fs.unlinkSync(pidFile);
    } catch {
      // ignore
    }
  }

  const port = Number(process.env.PGLITE_PORT || 5433);
  const host = "127.0.0.1";

  const db = new PGlite(dataDir);
  await db.waitReady;

  const server = new PGLiteSocketServer({
    db,
    port,
    host,
  });

  await server.start();
  console.log(`[PROPWISE DB] Local PostgreSQL (PGlite) listening on ${host}:${port} (data: ${dataDir})`);

  const shutdown = async () => {
    await server.stop();
    await db.close();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("[PROPWISE DB] Failed to start local PostgreSQL:", err);
  process.exit(1);
});
