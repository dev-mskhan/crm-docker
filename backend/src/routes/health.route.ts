import { Router } from "express";
import mongoose from "mongoose";
import { redisClient } from "../config/redis.js";

const router = Router();

/**
 * GET /api/health
 *
 * Public health endpoint — no authentication required.
 * Used by:
 *   - Docker HEALTHCHECK in docker-stack.yml (every 30 s)
 *   - nginx upstream health probing
 *   - External monitoring tools (UptimeRobot, Datadog, etc.)
 *
 * Returns 200 when all downstream services are reachable.
 * Returns 503 when MongoDB or Redis is unreachable, so that Docker
 * Swarm stops routing new requests to this replica.
 */
router.get("/", async (_req, res) => {
  const timestamp = new Date().toISOString();
  const uptime = process.uptime();

  // ── MongoDB ──────────────────────────────────────────────────────────────────
  // mongoose.connection.readyState values:
  //   0 = disconnected  1 = connected  2 = connecting  3 = disconnecting
  const mongoState = mongoose.connection.readyState;
  const mongoStatus: "connected" | "disconnected" =
    mongoState === 1 ? "connected" : "disconnected";

  // ── Redis ─────────────────────────────────────────────────────────────────────
  // ioredis.ping() resolves to "PONG" when the server responds.
  // We wrap it in try/catch because the connection may have dropped.
  let redisStatus: "connected" | "disconnected" = "disconnected";
  try {
    const pong = await redisClient.ping();
    redisStatus = pong === "PONG" ? "connected" : "disconnected";
  } catch {
    redisStatus = "disconnected";
  }

  // ── Memory ───────────────────────────────────────────────────────────────────
  // heapUsed  = memory actually in use by JS objects right now
  // heapTotal = total heap allocated by V8 (used + free space in the heap)
  const mem = process.memoryUsage();
  const toMB = (bytes: number): string =>
    `${Math.round(bytes / 1024 / 1024)} MB`;

  // ── Overall status ────────────────────────────────────────────────────────────
  const healthy = mongoStatus === "connected" && redisStatus === "connected";

  const body = {
    status: healthy ? "ok" : "degraded",
    timestamp,
    uptime: Math.round(uptime * 100) / 100,   // seconds, two decimal places
    services: {
      mongodb: mongoStatus,
      redis: redisStatus,
    },
    memory: {
      used: toMB(mem.heapUsed),
      total: toMB(mem.heapTotal),
    },
  };

  // 503 tells Docker Swarm to stop sending traffic to this replica until
  // the next health check passes. 200 keeps it in the load-balancer pool.
  res.status(healthy ? 200 : 503).json(body);
});

export default router;
