# Phase 10 — Health Checks

> **What this guide covers:**
> Testing the `/api/health` endpoint, reading Docker's per-container health
> status, and understanding how Swarm uses health checks to route traffic safely.
>
> All commands run from any directory. Replace container IDs shown below with
> the real IDs from your `docker ps` output.

---

## What the health endpoint returns

`GET /api/health` is served by `backend/src/routes/health.route.ts`.
It checks MongoDB and Redis before responding:

```json
{
  "status": "ok",
  "timestamp": "2025-01-01T10:00:00.000Z",
  "uptime": 3847.52,
  "services": {
    "mongodb": "connected",
    "redis": "connected"
  },
  "memory": {
    "used": "45 MB",
    "total": "128 MB"
  }
}
```

If MongoDB **or** Redis is unreachable, `status` becomes `"degraded"` and the
HTTP response code changes from `200` to `503`. A `503` tells Docker Swarm to
stop sending traffic to this backend replica immediately.

---

## Health checks in `docker-stack.yml`

Every service has a dedicated health check tuned to what that service actually does:

| Service | Test command | Why this command |
|---|---|---|
| **mongodb** | `mongosh --quiet --eval "db.adminCommand('ping').ok"` | Queries the MongoDB server directly — only passes when mongod is fully up and accepting connections |
| **redis** | `redis-cli -a $(cat /run/secrets/redis_password) ping` | Sends the Redis `PING` command — returns `PONG` when the server is alive |
| **backend** | `wget -qO- http://localhost:5000/api/health` | Hits our custom endpoint which in turn checks MongoDB and Redis |
| **frontend** | `wget -qO- http://127.0.0.1:80` | Confirms the nginx process is up and serving the static bundle on port 80 |
| **nginx** | `wget -qO- http://127.0.0.1:80/api/health` | Validates the full proxy chain: nginx → backend → MongoDB/Redis |

> **Why frontend uses port 80, not 5173:**
> Port 5173 is the Vite development server. The production frontend image
> (`crm-docker-frontend`) is a pre-built nginx container serving static HTML/CSS/JS
> files on port 80. There is no Vite process running at all in production.

---

## Step 1 — Test the health endpoint manually

With the stack running, call the endpoint through nginx:

```bash
curl http://localhost/api/health
```
Sends an HTTP GET through nginx (port 80) → backend → MongoDB/Redis check.
If everything is up you get a `200 OK` response.

Expected output when healthy:

```json
{
  "status": "ok",
  "timestamp": "2025-01-01T10:00:00.000Z",
  "uptime": 3847.52,
  "services": {
    "mongodb": "connected",
    "redis": "connected"
  },
  "memory": {
    "used": "45 MB",
    "total": "128 MB"
  }
}
```

Pretty-print the JSON response:

```bash
curl -s http://localhost/api/health | python3 -m json.tool
```
The `-s` flag suppresses curl's progress bar. `python3 -m json.tool` formats
the JSON with indentation for easy reading.

Check the HTTP status code directly:

```bash
curl -o /dev/null -s -w "%{http_code}\n" http://localhost/api/health
```
Prints only the HTTP response code: `200` when healthy, `503` when degraded.
Useful in scripts and monitoring checks.

Call the backend directly (bypasses nginx):

```bash
curl http://localhost:5000/api/health
```
Useful to diagnose whether a problem is in nginx or in the backend itself.
Only works if port 5000 is exposed to the host (it is not in the Swarm stack
by default — add `ports: - "5000:5000"` to the backend service for debugging).

---

## Step 2 — Check container health status with `docker ps`

```bash
docker ps
```
Lists all running containers. The `STATUS` column shows each container's
health status as reported by its Docker `HEALTHCHECK`.

Expected output (with health annotations):

```
CONTAINER ID   IMAGE                    STATUS                        NAMES
a1b2c3d4e5f6   crm-docker-backend       Up 5 minutes (healthy)        crm_backend.1.k7fxyz...
b2c3d4e5f6g7   crm-docker-backend       Up 4 minutes (healthy)        crm_backend.2.m8abcd...
c3d4e5f6g7h8   crm-docker-frontend      Up 5 minutes (healthy)        crm_frontend.1.p9efgh...
d4e5f6g7h8i9   crm-docker-frontend      Up 5 minutes (healthy)        crm_frontend.2.q0ijkl...
e5f6g7h8i9j0   crm-docker-frontend      Up 5 minutes (healthy)        crm_frontend.3.r1mnop...
f6g7h8i9j0k1   mongo:7                  Up 6 minutes (healthy)        crm_mongodb.1.s2qrst...
g7h8i9j0k1l2   redis:7-alpine           Up 6 minutes (healthy)        crm_redis.1.t3uvwx...
h8i9j0k1l2m3   nginx:alpine             Up 5 minutes (healthy)        crm_nginx.1.u4yzab...
i9j0k1l2m3n4   nginx:alpine             Up 5 minutes (healthy)        crm_nginx.2.v5cdef...
```

Status values you will see:

| Status | Meaning |
|---|---|
| `(healthy)` | Last health check passed. Container receives traffic. |
| `(unhealthy)` | Health check failed `retries` times in a row. Swarm stops routing here. |
| `(health: starting)` | Within the `start_period` — checks run but failures do not count yet. |
| No annotation | Service has no `HEALTHCHECK` configured. |

Filter to see only unhealthy containers:

```bash
docker ps --filter health=unhealthy
```
Returns only containers whose last health check failed. An empty result means
everything is passing.

---

## Step 3 — Check a specific container's health status

In Swarm mode, container names have a random suffix (e.g. `crm_backend.1.k7fxyzabc123`).
Use the filter flag to find the container ID without typing the full name:

```bash
docker inspect --format='{{.State.Health.Status}}' $(docker ps -qf name=crm_backend)
```
`docker ps -qf name=crm_backend` returns just the container ID of the first
backend replica. `docker inspect --format` then extracts the health status string.

Expected output:

```
healthy
```

Check each service in one go:

```bash
for svc in crm_backend crm_frontend crm_mongodb crm_redis crm_nginx; do
  id=$(docker ps -qf name=$svc)
  status=$(docker inspect --format='{{.State.Health.Status}}' $id 2>/dev/null || echo "not found")
  echo "$svc → $status"
done
```
Loops over every service and prints its health status on one line each.

Expected output:

```
crm_backend → healthy
crm_frontend → healthy
crm_mongodb → healthy
crm_redis → healthy
crm_nginx → healthy
```

Check all backend replicas individually (there are 2):

```bash
docker ps -f name=crm_backend --format "{{.Names}} → {{.Status}}"
```
Lists each replica with its full `(healthy)` / `(unhealthy)` status annotation
from the `STATUS` column.

---

## Step 4 — View health check logs for a container

Each Docker container stores the last 5 health check results in memory.
Viewing them tells you exactly what the health check ran and what it returned.

View all outputs for the first backend replica:

```bash
docker inspect --format='{{range .State.Health.Log}}{{.Output}}{{"\n"}}{{end}}' \
  $(docker ps -qf name=crm_backend)
```
The `range` template loops over the last 5 health check records and prints
the `Output` field (what the command wrote to stdout/stderr) from each.

Expected output when healthy (wget downloads the JSON body):

```
{"status":"ok","timestamp":"2025-01-01T10:00:00.000Z","uptime":3847.52,"services":{"mongodb":"connected","redis":"connected"},"memory":{"used":"45 MB","total":"128 MB"}}

{"status":"ok","timestamp":"2025-01-01T10:00:30.000Z","uptime":3877.51,"services":{"mongodb":"connected","redis":"connected"},"memory":{"used":"46 MB","total":"128 MB"}}
```

View the full health log including timestamps and exit codes:

```bash
docker inspect --format='{{json .State.Health}}' \
  $(docker ps -qf name=crm_backend) | python3 -m json.tool
```
Returns the complete health object as formatted JSON, including:
- `Status` — current overall status (`healthy` / `unhealthy` / `starting`)
- `FailingStreak` — consecutive failures since last success (resets on pass)
- `Log` — array of last 5 check results with `Start`, `End`, `ExitCode`, `Output`

Expected output:

```json
{
  "Status": "healthy",
  "FailingStreak": 0,
  "Log": [
    {
      "Start": "2025-01-01T10:01:00Z",
      "End": "2025-01-01T10:01:00.123Z",
      "ExitCode": 0,
      "Output": "{\"status\":\"ok\", ...}\n"
    },
    {
      "Start": "2025-01-01T10:01:30Z",
      "End": "2025-01-01T10:01:30.098Z",
      "ExitCode": 0,
      "Output": "{\"status\":\"ok\", ...}\n"
    }
  ]
}
```

What the exit codes mean:

| Exit code | Meaning |
|---|---|
| `0` | Health check passed — container is healthy |
| `1` | Health check failed — container may be unhealthy |
| `2` | Reserved — do not use (Docker ignores this) |

Inspect the MongoDB health log:

```bash
docker inspect --format='{{range .State.Health.Log}}Exit: {{.ExitCode}} | {{.Output}}{{"\n"}}{{end}}' \
  $(docker ps -qf name=crm_mongodb)
```
For MongoDB, a passing check outputs nothing (mongosh exits silently with `0`).
A failing check shows the connection error message.

---

## Quick Reference

```bash
# Test endpoint through nginx
curl http://localhost/api/health

# Pretty-print the response
curl -s http://localhost/api/health | python3 -m json.tool

# Check HTTP status code only
curl -o /dev/null -s -w "%{http_code}\n" http://localhost/api/health

# Show all containers + health status
docker ps

# Show only unhealthy containers
docker ps --filter health=unhealthy

# Health status for one service
docker inspect --format='{{.State.Health.Status}}' $(docker ps -qf name=crm_backend)

# Health status for all services
for svc in crm_backend crm_frontend crm_mongodb crm_redis crm_nginx; do
  id=$(docker ps -qf name=$svc)
  status=$(docker inspect --format='{{.State.Health.Status}}' $id 2>/dev/null || echo "not found")
  echo "$svc → $status"
done

# View last 5 health check outputs
docker inspect --format='{{range .State.Health.Log}}{{.Output}}{{"\n"}}{{end}}' \
  $(docker ps -qf name=crm_backend)

# Full health log as JSON
docker inspect --format='{{json .State.Health}}' \
  $(docker ps -qf name=crm_backend) | python3 -m json.tool
```

---

## Learning Notes

### What Docker health checks do

A Docker `HEALTHCHECK` instruction tells the Docker daemon to run a command
**inside the container** on a fixed schedule (every `interval` seconds).
Based on the exit code of that command, Docker marks the container as
`healthy` (exit 0) or `unhealthy` (exit 1).

```
  Every 30 seconds:
  ┌────────────────────────────────────────────────────────┐
  │  Docker daemon                                         │
  │       │                                                │
  │       │  runs inside the container:                    │
  │       │  wget -qO- http://localhost:5000/api/health    │
  │       │                                                │
  │       ▼                                                │
  │  Exit 0 → status: healthy   → keep routing traffic     │
  │  Exit 1 → FailingStreak++   → if streak ≥ retries:    │
  │           status: unhealthy → stop routing traffic     │
  └────────────────────────────────────────────────────────┘
```

Without a health check, Docker assumes the container is healthy as long as
the process is running. A backend that boots but immediately crashes its DB
connection would still be marked "Up" — and Swarm would keep sending users
to it, generating errors.

---

### How Swarm uses health to route traffic

Docker Swarm integrates container health directly into its load balancer:

```
  User request → nginx → Swarm VIP (Virtual IP) for crm_backend
                                     │
                          ┌──────────┴──────────┐
                          │                     │
                    backend.1               backend.2
                  (healthy ✓)            (unhealthy ✗)
                      │                       │
               receives traffic       REMOVED from pool
                                      Swarm tries to restart
```

When a backend replica fails its health check `retries` times in a row,
Swarm **removes it from the load balancer pool** — new requests only go to
the remaining healthy replicas. Swarm also immediately schedules a replacement
task on an available node.

This means a user request will **never** be routed to a container that has
failed its health check. They might wait slightly longer if there is only one
healthy replica left, but they will not receive an error from a broken backend.

---

### Difference between health check and restart policy

These two mechanisms sound similar but solve different problems:

| | Health check | Restart policy |
|---|---|---|
| **Detects** | Application-level problems (DB disconnected, OOM, deadlock) | Process-level problems (crash, exit code != 0) |
| **Triggers when** | Health check command exits with code 1 | Container process exits |
| **Action** | Mark unhealthy, remove from load balancer | Restart the container |
| **Swarm response** | Stop routing traffic, schedule new task | Schedule new task |
| **Works even if** | Process is running but broken | Process is completely gone |

A container can be running (the Node.js process is alive) but unhealthy
(it cannot connect to MongoDB). The health check catches this. The restart
policy would not — because the process never exited.

In `docker-stack.yml` both are configured for the backend:

```yaml
healthcheck:
  test: ["CMD", "wget", "-qO-", "http://localhost:5000/api/health"]
  interval: 30s   # run the check every 30 seconds
  timeout: 10s    # if the check takes longer than 10s, treat as failure
  retries: 3      # must fail 3 times IN A ROW before marking unhealthy

deploy:
  restart_policy:
    condition: on-failure   # restart when the process exits with non-zero code
    delay: 10s
    max_attempts: 3
```

---

### What `start_period` does

When a container first starts, it needs time to:
- Connect to the database
- Load configuration
- Warm up caches
- Run any startup migrations

During this warm-up window, a health check failure is **expected** and should
not count as a real failure. The `start_period` solves this:

```
  Container starts
       │
       │ start_period (40s for backend, 30s for frontend)
       │ ┌────────────────────────────────────────────────┐
       │ │  Health checks run on schedule                 │
       │ │  Failures during this window are IGNORED       │
       │ │  (FailingStreak stays at 0)                    │
       │ └────────────────────────────────────────────────┘
       │
       │ After start_period expires
       │ ┌────────────────────────────────────────────────┐
       │ │  Health check failures NOW count               │
       │ │  3 failures → container marked unhealthy       │
       │ └────────────────────────────────────────────────┘
```

Without `start_period`, a slow-starting service (e.g. MongoDB which may take
30–40 seconds to finish init) would immediately be marked unhealthy and Swarm
would restart it in a crash loop — it never gets a chance to fully start.

`start_period` values in this project:

| Service | `start_period` | Reason |
|---|---|---|
| mongodb | 40s | Initial setup (creating users, indexes) takes time |
| redis | 20s | Fast to start, but needs to load AOF log if it exists |
| backend | 40s | Waits for MongoDB and Redis to be ready |
| frontend | 30s | nginx starts fast but this allows margin |
| nginx | 20s | Pure proxy, starts immediately |

---

### Why `/api/health` checks MongoDB and Redis too

The simplest health check possible is:

```typescript
app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
```

This only proves the Node.js process is running. It does NOT tell you whether
the application can actually serve users. Consider these scenarios:

**Scenario A — MongoDB is down:**
```
User request → nginx → backend (healthy?) → mongoose.find() → Error: ECONNREFUSED
User sees: 500 Internal Server Error
```
With the simple check, the backend reports `healthy` and keeps receiving traffic,
even though every database query fails for every user.

**Scenario B — Redis is down:**
```
User logs in → backend (healthy?) → setRefreshToken() → Redis ECONNREFUSED
User sees: Session could not be created
```
Same problem — healthy container, broken experience.

**With the full health check:**
```
MongoDB goes down
    ↓
Next health check: mongoose.connection.readyState = 0 (disconnected)
    ↓
/api/health returns: { "status": "degraded", "services": { "mongodb": "disconnected" } }
    ↓
HTTP 503 — exit code 1
    ↓
Docker marks backend.1 as unhealthy after 3 consecutive failures
    ↓
Swarm stops routing to backend.1, alerts ops team, schedules replacement
```

The rule: **a health check should verify that the service can do its actual
job**, not just that the process started. For a CRM backend, the job is
serving API requests that touch MongoDB and Redis. If either is unreachable,
the backend cannot do its job and should be treated as unhealthy.
