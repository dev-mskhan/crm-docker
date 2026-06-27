# Phase 11 — Monitoring & Observability

> **What you will have after this guide:**
> - Prometheus collecting metrics every 15 seconds from your backend, containers, and host
> - Grafana dashboards visualising request rates, latency, memory, CPU, and disk
> - `/api/metrics` endpoint on the backend exposing application metrics
>
> All commands run from the **project root** (`crm-docker/`).

---

## Architecture overview

```
  Browser / Users
       │
       ▼
  ┌─────────────────────────────────────────────────────────┐
  │  crm-network                                            │
  │                                                         │
  │  backend:5000 ──────► /api/metrics (prom-client)        │
  │       ▲                                                 │
  │       │  scrape every 15s                               │
  │  Prometheus:9090 ◄──── cadvisor:8080 (container stats)  │
  │       ▲           ◄──── node-exporter:9100 (host stats) │
  │       │                                                 │
  │  Grafana:3000 ────────► reads time-series data          │
  └─────────────────────────────────────────────────────────┘
```

---

## Step 1 — Install prom-client in the backend

```bash
cd backend && npm install prom-client
```
Adds `prom-client` — the official Prometheus client library for Node.js — to
the backend's `package.json`. It provides `Counter`, `Histogram`, `Gauge`,
and `collectDefaultMetrics`.

Verify it was installed:

```bash
cat backend/package.json | grep prom-client
```
You should see `"prom-client": "^15.x.x"` in the dependencies section.

---

## Step 2 — Start the monitoring stack

```bash
docker compose -f docker-compose.monitoring.yml up -d
```
Starts four containers in the background: Prometheus, Grafana, cAdvisor, and
node-exporter. All four join `crm-network` so Prometheus can reach the backend.

Confirm all four containers started:

```bash
docker compose -f docker-compose.monitoring.yml ps
```

Expected output:

```
NAME               IMAGE                              STATUS
crm-prometheus     prom/prometheus:latest             Up (healthy)
crm-grafana        grafana/grafana:latest             Up (healthy)
crm-cadvisor       gcr.io/cadvisor/cadvisor:latest   Up (healthy)
crm-node-exporter  prom/node-exporter:latest          Up (healthy)
```

Check Prometheus is scraping correctly:

```bash
docker logs crm-prometheus 2>&1 | tail -10
```
Should show startup messages with no error lines.

---

## Step 3 — Open Prometheus

```bash
start http://localhost:9090
```

Or open `http://localhost:9090` in your browser manually.

**Check that all scrape targets are UP:**

1. Click **Status** → **Targets** in the top menu
2. You should see three targets listed, all with state **UP**:

```
crm-backend   backend:5000   UP   last scrape: 3s ago
cadvisor      cadvisor:8080  UP   last scrape: 5s ago
node-exporter node-exporter:9100 UP  last scrape: 2s ago
```

If a target shows **DOWN**, the endpoint is unreachable — check the backend is
running and on the same `crm-network`.

**Run a test query in the Expression browser:**

Click the **Graph** tab, type this into the expression box, and press **Execute**:

```
http_requests_total
```
Shows the raw counter value for every route. If you have sent any requests to
the backend, you will see rows with labels `method`, `route`, `status_code`.

```
rate(http_requests_total[5m])
```
Shows requests per second averaged over the last 5 minutes — more useful
for dashboards than the raw counter.

```
histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m]))
```
Shows the 95th percentile latency — 95 % of requests are faster than this.

---

## Step 4 — Open Grafana

```bash
start http://localhost:3000
```

Or open `http://localhost:3000` in your browser.

Login credentials:

```
Username: admin
Password: admin123
```

The Prometheus datasource is **automatically provisioned** — you do not need
to add it manually. To verify it was configured:

1. Click the hamburger menu (≡) → **Connections** → **Data sources**
2. You should see **Prometheus** listed with a green tick

Click **Prometheus** → **Save & test** — it should say
`"Successfully queried the Prometheus API"`.

---

## Step 5 — Add Prometheus datasource manually (if not auto-provisioned)

Skip this step if Step 4 already showed Prometheus in the datasources list.

1. Click **≡** → **Connections** → **Data sources** → **Add data source**
2. Choose **Prometheus** from the list
3. In the **URL** field enter: `http://prometheus:9090`
4. Leave all other settings as default
5. Scroll to the bottom and click **Save & test**
6. You should see: `"Successfully queried the Prometheus API"`

---

## Step 6 — Import the Node Exporter dashboard

This dashboard shows host-level metrics: CPU, memory, disk I/O, network.

1. Click **≡** → **Dashboards** → **New** → **Import**
2. In the **Import via grafana.com** field, type: `1860`
3. Click **Load**
4. In the **Prometheus** dropdown, select **Prometheus**
5. Click **Import**

You now have a full host metrics dashboard. Key panels:
- **CPU Usage** — percentage of CPU being used on the host
- **Memory Usage** — RAM used vs available
- **Disk I/O** — read/write throughput per second
- **Network Traffic** — bytes in/out per second

---

## Step 7 — Import the cAdvisor dashboard

This dashboard shows per-container metrics: CPU, memory, network per container.

1. Click **≡** → **Dashboards** → **New** → **Import**
2. In the **Import via grafana.com** field, type: `893`
3. Click **Load**
4. In the **Prometheus** dropdown, select **Prometheus**
5. Click **Import**

You now have a container metrics dashboard. Key panels:
- **Container CPU Usage** — which container is using the most CPU
- **Container Memory Usage** — RAM used per container
- **Container Network I/O** — traffic per container
- **Container Filesystem Usage** — disk used per container

---

## Step 8 — Test the metrics endpoint directly

```bash
curl http://localhost/api/metrics
```
Sends an HTTP request through nginx to the backend's metrics endpoint. Prometheus
reads this same endpoint automatically every 15 seconds.

Expected output (first 20 lines):

```
# HELP http_requests_total Total number of HTTP requests received
# TYPE http_requests_total counter
http_requests_total{app="crm-backend",method="GET",route="/api/health",status_code="200"} 42
http_requests_total{app="crm-backend",method="POST",route="/api/auth/login",status_code="200"} 7
# HELP http_request_duration_seconds Duration of HTTP requests in seconds
# TYPE http_request_duration_seconds histogram
http_request_duration_seconds_bucket{app="crm-backend",method="GET",route="/api/health",le="0.01"} 40
http_request_duration_seconds_bucket{app="crm-backend",method="GET",route="/api/health",le="0.05"} 42
...
# HELP nodejs_heap_size_total_bytes Process heap size from Node.js in bytes.
# TYPE nodejs_heap_size_total_bytes gauge
nodejs_heap_size_total_bytes{app="crm-backend"} 28311552
```

Count how many metric families are exposed:

```bash
curl -s http://localhost/api/metrics | grep "^# HELP" | wc -l
```
Typically 35–45 metric families: your two custom metrics plus all the default
Node.js process metrics.

Send several test requests first so the counter has data:

```bash
curl http://localhost/api/health
curl http://localhost/api/health
curl http://localhost/api/health
curl http://localhost/api/metrics | grep http_requests_total
```

Expected output after the three health checks:

```
http_requests_total{app="crm-backend",method="GET",route="/api/health",status_code="200"} 3
```

---

## Quick Reference

```bash
# Start monitoring stack
docker compose -f docker-compose.monitoring.yml up -d

# Check all containers are healthy
docker compose -f docker-compose.monitoring.yml ps

# Stop monitoring (data is preserved)
docker compose -f docker-compose.monitoring.yml down

# Stop and wipe all metric data
docker compose -f docker-compose.monitoring.yml down -v

# View Prometheus logs
docker logs crm-prometheus --tail 20

# View Grafana logs
docker logs crm-grafana --tail 20

# Test metrics endpoint
curl http://localhost/api/metrics

# Test Prometheus health
curl http://localhost:9090/-/healthy

# Reload Prometheus config without restart (after editing prometheus.yml)
curl -X POST http://localhost:9090/-/reload
```

---

## Learning Notes

### What Prometheus is and how scraping works

Prometheus is a **pull-based** time-series database. Instead of your application
pushing data to a central server, Prometheus contacts each target and pulls its
metrics on a fixed schedule (every 15 seconds in this project).

```
  Prometheus (the puller)
       │
       │  GET /api/metrics every 15s
       ▼
  backend:5000/api/metrics
  (returns plain text in Prometheus exposition format)
       │
       ▼
  Prometheus stores the values as time series:
  {metric_name, labels} → [(timestamp, value), (timestamp, value), ...]
```

The exposition format is simple plain text:

```
# HELP http_requests_total Total number of HTTP requests received
# TYPE http_requests_total counter
http_requests_total{method="GET",route="/api/health",status_code="200"} 42
```

Each line: `metric_name{label="value"} numeric_value`.
Prometheus records the timestamp automatically when it scrapes.

**Why pull instead of push?**
- The monitoring system controls the scrape rate — no client can flood Prometheus
- If a target goes down, Prometheus knows immediately (scrape fails = target DOWN)
- No firewall rules needed for apps to reach a central server
- Targets are registered in `prometheus.yml` — one place to see everything

---

### What Grafana is

Grafana is a **dashboarding and visualisation** tool. It does not store metrics
— it reads them from data sources (Prometheus, in this project) and turns them
into charts, graphs, and alerts.

Grafana speaks PromQL (Prometheus Query Language) to query data:

```
rate(http_requests_total[5m])
```

Returns requests per second, averaged over the last 5 minutes — perfect for
a "Requests per second" panel.

```
histogram_quantile(0.99, rate(http_request_duration_seconds_bucket[5m]))
```

Returns the 99th percentile latency — the slowest 1 % of requests.

Grafana connects to Prometheus via the provisioned datasource at
`http://prometheus:9090`. All queries from Grafana panels go to Prometheus,
which queries its local time-series storage and returns results.

---

### What cAdvisor collects (container metrics)

cAdvisor (Container Advisor) runs on the Docker host and reads container metrics
directly from the Linux kernel's **cgroups** filesystem (`/sys/fs/cgroup`).
It exposes metrics at `:8080/metrics`.

Key metrics collected per container:

```
container_cpu_usage_seconds_total{name="crm-backend"}
container_memory_usage_bytes{name="crm-backend"}
container_network_receive_bytes_total{name="crm-backend"}
container_network_transmit_bytes_total{name="crm-backend"}
container_fs_reads_bytes_total{name="crm-backend"}
container_fs_writes_bytes_total{name="crm-backend"}
```

With these, you can build dashboards that answer:
- "Which container is consuming the most CPU right now?"
- "Is the backend running out of memory?"
- "How much network traffic is nginx handling?"

cAdvisor requires `privileged: true` in the compose file because reading cgroup
metrics from the host requires elevated capabilities.

---

### What node-exporter collects (host metrics)

node-exporter reads directly from the Linux kernel's `/proc` and `/sys`
filesystems to collect host-level metrics. These are machine-level, not
container-level.

Key metrics exposed:

```
node_cpu_seconds_total{mode="idle|user|system|..."}
node_memory_MemAvailable_bytes
node_disk_read_bytes_total{device="sda"}
node_disk_written_bytes_total{device="sda"}
node_network_receive_bytes_total{device="eth0"}
node_filesystem_avail_bytes{mountpoint="/"}
node_load1   (1-minute load average)
node_load5   (5-minute load average)
```

Use node-exporter to answer:
- "Is the host machine running out of disk space?"
- "What is the system load average over the last 5 minutes?"
- "How much free RAM does the host have (not just containers)?"

Dashboard ID `1860` on Grafana.com is the standard Node Exporter Full dashboard.

---

### What prom-client does in Node.js

`prom-client` is the Node.js implementation of the Prometheus client library.
It provides two things:

**1. Default metrics** (`collectDefaultMetrics`)
Automatically exposes ~30 process-level metrics:

```
nodejs_heap_size_total_bytes           — total V8 heap allocated
nodejs_heap_size_used_bytes            — V8 heap currently in use
nodejs_external_memory_bytes           — memory used by C++ objects
nodejs_gc_duration_seconds             — garbage collection pauses
nodejs_eventloop_lag_seconds           — event loop latency
process_cpu_seconds_total              — CPU time used by this process
process_open_fds                       — number of open file descriptors
```

**2. Custom metrics** (Counter, Histogram, Gauge)
You define metrics specific to your application logic:

```typescript
// In metrics.ts — define once
export const httpRequestsTotal = new Counter({...});

// In metricsMiddleware.ts — call on every request
httpRequestsTotal.inc({ method, route, status_code });
```

prom-client formats all registered metrics into the Prometheus text exposition
format when you call `register.metrics()` — that is what `/api/metrics` returns.

---

### The four golden signals

The Four Golden Signals are the minimum set of metrics that Google's SRE team
recommends for monitoring any service. With Prometheus + Grafana + prom-client,
all four are covered in this project:

```
  ┌─────────────────────────────────────────────────────────────────┐
  │  LATENCY — How long does a request take?                        │
  │  Metric: http_request_duration_seconds                          │
  │  Query:  histogram_quantile(0.95, rate(..._bucket[5m]))         │
  │  Alert if: p95 > 500ms                                          │
  ├─────────────────────────────────────────────────────────────────┤
  │  TRAFFIC — How many requests per second?                        │
  │  Metric: http_requests_total                                    │
  │  Query:  rate(http_requests_total[5m])                          │
  │  Use:    capacity planning, abnormal spikes                     │
  ├─────────────────────────────────────────────────────────────────┤
  │  ERRORS — What fraction of requests are failing?                │
  │  Metric: http_requests_total{status_code=~"5.."}               │
  │  Query:  rate(...{status_code=~"5.."}[5m]) / rate(...[5m])      │
  │  Alert if: error rate > 1%                                      │
  ├─────────────────────────────────────────────────────────────────┤
  │  SATURATION — How full is the system?                           │
  │  Metrics: nodejs_heap_size_used_bytes, container_cpu_usage...   │
  │  Query:  node_memory_MemAvailable_bytes / node_memory_MemTotal  │
  │  Alert if: memory usage > 85%                                   │
  └─────────────────────────────────────────────────────────────────┘
```

---

### Difference between Counter, Gauge, and Histogram in Prometheus

These are the three most common metric types. Choosing the right one matters
because PromQL queries and aggregations work differently for each.

**Counter**
```
A value that only goes UP. Never decreases. Resets to 0 on restart.
```
- Example: `http_requests_total`, `errors_total`, `bytes_sent_total`
- Query: use `rate()` to get per-second rate: `rate(http_requests_total[5m])`
- Never use a Counter for values that can decrease (like current memory usage)

**Gauge**
```
A value that can go UP or DOWN. Represents a snapshot.
```
- Example: `nodejs_heap_size_used_bytes`, `active_connections`, `temperature_celsius`
- Query: use directly or with `avg_over_time()`: `avg_over_time(heap_used[1h])`
- Use for anything that represents a current state

**Histogram**
```
Records the DISTRIBUTION of values across predefined buckets.
Automatically creates three series per metric name:
  - _bucket{le="0.1"}  — requests that finished in ≤ 100ms
  - _sum              — total duration of all requests combined
  - _count            — total number of requests observed
```
- Example: `http_request_duration_seconds`, `db_query_duration_seconds`
- Query: `histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m]))`
- Use for any measurement where you care about percentiles and distribution

Side-by-side comparison:

```
  Metric                  | Type      | Example query
  ────────────────────────┼───────────┼───────────────────────────────────────
  http_requests_total     | Counter   | rate(http_requests_total[5m])
  active_connections      | Gauge     | active_connections
  request_duration_sec    | Histogram | histogram_quantile(0.95, rate(...[5m]))
  node_memory_avail_bytes | Gauge     | node_memory_MemAvailable_bytes
  errors_total            | Counter   | rate(errors_total[5m])
  heap_used_bytes         | Gauge     | nodejs_heap_size_used_bytes
```

**Rule of thumb:**
- Did it happen and you want to count it? → **Counter**
- What is it right now? → **Gauge**
- How long did it take (and you want percentiles)? → **Histogram**