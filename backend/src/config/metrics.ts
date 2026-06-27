import { collectDefaultMetrics, Counter, Histogram, Registry } from "prom-client";

// ── Registry ─────────────────────────────────────────────────────────────────
// A Registry is the container for all metrics. We create one explicit
// instance rather than using the global default, which prevents metrics
// leaking between test runs or module reloads.
export const register = new Registry();

register.setDefaultLabels({ app: "crm-backend" });

// ── Default Node.js metrics ──────────────────────────────────────────────────
// Automatically collects ~30 process-level metrics including:
//   - process_cpu_seconds_total
//   - process_heap_bytes
//   - nodejs_eventloop_lag_seconds
//   - nodejs_active_handles_total
//   - nodejs_version_info
collectDefaultMetrics({ register });

// ── HTTP request counter ──────────────────────────────────────────────────────
// Incremented once per finished HTTP request.
// Labels:
//   method     — GET, POST, PATCH, DELETE
//   route      — Express route pattern, e.g. /api/customers/:id
//   status_code — 200, 201, 400, 401, 404, 500 …
//
// Type: Counter (monotonically increasing, never decreases)
// Use: rate(http_requests_total[5m]) → requests per second over last 5 minutes
export const httpRequestsTotal = new Counter<
  "method" | "route" | "status_code"
>({
  name: "http_requests_total",
  help: "Total number of HTTP requests received",
  labelNames: ["method", "route", "status_code"],
  registers: [register],
});

// ── HTTP request duration histogram ──────────────────────────────────────────
// Records the time taken to process each request in seconds.
// Labels:
//   method — GET, POST, PATCH, DELETE
//   route  — Express route pattern
//
// Type: Histogram (buckets + sum + count)
// Use: histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m]))
//      → 95th percentile latency over the last 5 minutes
//
// Bucket boundaries are chosen to capture typical web API response times:
//   10ms, 50ms, 100ms, 200ms, 500ms, 1s, 2s, 5s
export const httpRequestDuration = new Histogram<"method" | "route">({
  name: "http_request_duration_seconds",
  help: "Duration of HTTP requests in seconds",
  labelNames: ["method", "route"],
  buckets: [0.01, 0.05, 0.1, 0.2, 0.5, 1, 2, 5],
  registers: [register],
});
