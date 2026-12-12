import { getHealthStatus } from "../services/healthService.js";

export function checkHealth(_req, res) {
  const health = getHealthStatus();
  const statusCode = health.status === "ok" ? 200 : 503;
  res.status(statusCode).json(health);
}
