import { getDbState } from "../config/db.js";

export function getHealthStatus() {
  const db = getDbState();
  const ok = db === "connected";

  return {
    status: ok ? "ok" : "degraded",
    db,
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}
