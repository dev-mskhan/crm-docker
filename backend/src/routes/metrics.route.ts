import { Router } from "express";
import { register } from "../config/metrics.js";

const router = Router();

/**
 * GET /api/metrics
 *
 * Exposes Prometheus-format metrics for scraping.
 * No authentication — Prometheus must be able to scrape this endpoint
 * without a session token.
 *
 * Content-Type is set to register.contentType which Prometheus requires
 * to correctly parse the text/plain exposition format.
 *
 * Registered in app.ts BEFORE the authenticate middleware.
 */
router.get("/", async (_req, res) => {
  res.set("Content-Type", register.contentType);
  res.end(await register.metrics());
});

export default router;
