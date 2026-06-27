import type { Request, Response, NextFunction } from "express";
import { httpRequestsTotal, httpRequestDuration } from "../config/metrics.js";

// ── Route extraction ──────────────────────────────────────────────────────────
// We read req.route.path (the Express route PATTERN, e.g. "/:id") rather than
// req.path (the actual URL, e.g. "/507f1f77bcf86cd799439011").
// Using the pattern prevents unbounded label cardinality — if every ObjectId
// became its own label value, Prometheus would store millions of time series.
//
// req.route is typed as `any` in @types/express. We define an interface so our
// code does not spread `any` beyond this one cast.
interface ExpressRoute {
  path: string;
}

function extractRoute(req: Request): string {
  const matched = req.route as ExpressRoute | undefined;
  // req.baseUrl  is the prefix the router was mounted at, e.g. "/api/customers"
  // matched.path is the sub-pattern within the router,  e.g. "/:id"
  // Together they form the full pattern:                 "/api/customers/:id"
  return req.baseUrl + (matched?.path ?? req.path);
}

// ── Middleware ────────────────────────────────────────────────────────────────
// Registered in app.ts BEFORE all route handlers so every request is captured.
// Measurements are taken in the "finish" event so we know the final status code
// and the route pattern has been resolved by Express.
export function metricsMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  // Record the wall-clock time at the start of the request
  const startAt = process.hrtime.bigint();

  res.on("finish", () => {
    const method = req.method;
    const route = extractRoute(req);
    const statusCode = String(res.statusCode);

    // Duration in seconds — hrtime.bigint() returns nanoseconds
    const durationSec =
      Number(process.hrtime.bigint() - startAt) / 1_000_000_000;

    httpRequestsTotal.inc({ method, route, status_code: statusCode });
    httpRequestDuration.observe({ method, route }, durationSec);
  });

  next();
}
