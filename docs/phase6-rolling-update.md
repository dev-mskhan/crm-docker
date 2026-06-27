# Phase 6 — Zero Downtime Rolling Updates

> **What you will achieve after this guide:**
> Deploy a new version of the backend (2 replicas) and frontend (3 replicas)
> with zero downtime — users stay connected throughout every update.
>
> All commands run from the **project root** (`crm-docker/`).
> Replace `shahzaibk10` with your real Docker Hub username everywhere.

---

## Part A — Backend Rolling Update (v1.0.0 → v1.1.0)

### Step 1 — Build the new backend image

```bash
docker build -t crm-docker-backend:v1.1.0 ./backend
```
Runs the multi-stage Dockerfile inside `./backend/`. The final image is tagged
`crm-docker-backend:v1.1.0` locally. Nothing is pushed yet.

Confirm the image was built:

```bash
docker images crm-docker-backend
```
You should see both `v1.0.0` and `v1.1.0` listed with different image IDs.

Expected output:

```
REPOSITORY            TAG       IMAGE ID       CREATED          SIZE
crm-docker-backend    v1.1.0    a3f8c1d2e4b5   10 seconds ago   108MB
crm-docker-backend    v1.0.0    6f70fb439bc6   2 days ago       108MB
```

---

### Step 2 — Tag v1.1.0 for Docker Hub

```bash
docker tag crm-docker-backend:v1.1.0 shahzaibk10/crm-docker-backend:v1.1.0
```
Creates a remote-registry alias pointing to the same image. Nothing is
uploaded — `docker tag` only adds a name pointer.

```bash
docker tag crm-docker-backend:v1.1.0 shahzaibk10/crm-docker-backend:latest
```
Advances the `latest` tag to point to the new version. Servers using `:latest`
will get this build on their next pull.

Confirm both tags are ready:

```bash
docker images shahzaibk10/crm-docker-backend
```

Expected output:

```
REPOSITORY                        TAG       IMAGE ID       CREATED         SIZE
shahzaibk10/crm-docker-backend    v1.1.0    a3f8c1d2e4b5   2 minutes ago   108MB
shahzaibk10/crm-docker-backend    latest    a3f8c1d2e4b5   2 minutes ago   108MB
```
All three local tags share the same Image ID — they are aliases of one image.

---

### Step 3 — Push v1.1.0 to Docker Hub

```bash
docker push shahzaibk10/crm-docker-backend:v1.1.0
```
Uploads the image layers for `v1.1.0`. This is the only push that sends actual
data — the layer upload happens once.

```bash
docker push shahzaibk10/crm-docker-backend:latest
```
Pushes the `latest` tag manifest. Layers already exist on Hub from the line
above, so this completes in seconds.

Verify at: `https://hub.docker.com/r/shahzaibk10/crm-docker-backend/tags`
— both `v1.1.0` and `latest` should appear with a fresh push timestamp.

---

### Step 4 — Run the Rolling Update on the Backend Service

```bash
docker service update \
  --image shahzaibk10/crm-docker-backend:v1.1.0 \
  --update-parallelism 1 \
  --update-delay 10s \
  --update-order start-first \
  crm_backend
```
Tells Swarm to update the `crm_backend` service one replica at a time, starting
each new `v1.1.0` container before stopping the old `v1.0.0` one, with a 10
second wait between each replica update. Users never see a gap in service.

> **How Swarm processes this with 2 replicas:**
>
> ```
> Before:
>   backend.1  v1.0.0  RUNNING  ← serving traffic
>   backend.2  v1.0.0  RUNNING  ← serving traffic
>
> Stage 1 — start-first:
>   backend.1  v1.0.0  RUNNING  ← still serving
>   backend.2  v1.0.0  RUNNING  ← still serving
>   backend.3  v1.1.0  STARTING ← new task warming up
>
> Stage 1 — health check passes:
>   backend.1  v1.0.0  SHUTDOWN ← gracefully stopped
>   backend.2  v1.0.0  RUNNING  ← still serving
>   backend.3  v1.1.0  RUNNING  ← now serving
>
> [10 second delay]
>
> Stage 2 — start-first:
>   backend.2  v1.0.0  RUNNING  ← still serving
>   backend.3  v1.1.0  RUNNING  ← serving
>   backend.4  v1.1.0  STARTING ← next task warming up
>
> Stage 2 — health check passes:
>   backend.2  v1.0.0  SHUTDOWN ← gracefully stopped
>   backend.3  v1.1.0  RUNNING  ← serving
>   backend.4  v1.1.0  RUNNING  ← serving
>
> Done — all replicas on v1.1.0, zero downtime.
> ```

---

### Step 5 — Watch the Rollout Live

**On Linux / macOS / WSL:**

```bash
watch -n 2 docker service ps crm_backend
```
Refreshes the task list every 2 seconds so you can see each replica transition
from `v1.0.0` to `v1.1.0` in real time. Press `Ctrl+C` to stop watching.

**On Windows PowerShell (no `watch` command):**

```powershell
while ($true) { Clear-Host; docker service ps crm_backend; Start-Sleep 3 }
```
Clears the screen and reprints the task list every 3 seconds. Press `Ctrl+C`
to stop.

What you see **during** the rollout:

```
ID             NAME          IMAGE                                    NODE      DESIRED STATE   CURRENT STATE
xxxxxxxxxxxx   crm_backend.1 shahzaibk10/crm-docker-backend:v1.1.0   manager   Running         Starting 5 seconds ago
xxxxxxxxxxxx   crm_backend.2 shahzaibk10/crm-docker-backend:v1.0.0   manager   Running         Running 12 minutes ago
xxxxxxxxxxxx   crm_backend.1 shahzaibk10/crm-docker-backend:v1.0.0   manager   Shutdown        Shutdown 5 seconds ago
```

---

### Step 6 — Confirm All Replicas Updated

```bash
docker service ps crm_backend
```
Lists all current and historical tasks for the backend service. A successful
update shows all running tasks on `v1.1.0` and all old tasks as `Shutdown`.

Expected output after a successful update:

```
ID             NAME            IMAGE                                    NODE      DESIRED STATE   CURRENT STATE            ERROR
xxxxxxxxxxxx   crm_backend.1   shahzaibk10/crm-docker-backend:v1.1.0   manager   Running         Running 2 minutes ago
xxxxxxxxxxxx   crm_backend.2   shahzaibk10/crm-docker-backend:v1.1.0   manager   Running         Running 1 minute ago
xxxxxxxxxxxx   crm_backend.1   shahzaibk10/crm-docker-backend:v1.0.0   manager   Shutdown        Shutdown 2 minutes ago
xxxxxxxxxxxx   crm_backend.2   shahzaibk10/crm-docker-backend:v1.0.0   manager   Shutdown        Shutdown 1 minute ago
```

Check the service summary:

```bash
docker service inspect crm_backend --pretty
```
Prints a human-readable summary of the service configuration, showing the
current image, replica count, and update policy. Confirm `Image` shows `v1.1.0`.

---

### Step 7 — Rollback the Backend if Something Goes Wrong

If `v1.1.0` has a bug — health checks start failing, error rates spike, or
users report issues — roll back to `v1.0.0` with a single command:

```bash
docker service rollback crm_backend
```
Swarm immediately begins replacing every `v1.1.0` task with the last known
good configuration (`v1.0.0`). The same `start-first` strategy applies —
`v1.0.0` containers start and pass health checks before `v1.1.0` ones stop.

Watch the rollback progress:

```bash
watch -n 2 docker service ps crm_backend
```
You will see new `v1.0.0` tasks appear as `Starting`, then `Running`, while
`v1.1.0` tasks transition to `Shutdown`.

Confirm rollback is complete:

```bash
docker service ps crm_backend --filter desired-state=running
```
Filters to show only currently running tasks. All rows should show `v1.0.0`
when the rollback finishes.

Expected output after rollback:

```
ID             NAME            IMAGE                                    NODE      DESIRED STATE   CURRENT STATE
xxxxxxxxxxxx   crm_backend.1   shahzaibk10/crm-docker-backend:v1.0.0   manager   Running         Running 30 seconds ago
xxxxxxxxxxxx   crm_backend.2   shahzaibk10/crm-docker-backend:v1.0.0   manager   Running         Running 20 seconds ago
```

---

## Part B — Frontend Rolling Update (v1.0.0 → v1.1.0)

The frontend build requires the `VITE_API_URL` build argument because Vite
bakes the API URL into the static bundle at build time.

### Step 1 — Build the new frontend image

```bash
docker build --build-arg VITE_API_URL=http://localhost -t crm-docker-frontend:v1.1.0 ./frontend
```
Builds the React app with the API URL embedded, then packages the static files
into an nginx alpine image. The `--build-arg` passes the backend URL to Vite.

Confirm the build:

```bash
docker images crm-docker-frontend
```

Expected output:

```
REPOSITORY             TAG       IMAGE ID       CREATED          SIZE
crm-docker-frontend    v1.1.0    b7e2a9f3c1d4   15 seconds ago   26MB
crm-docker-frontend    v1.0.0    5e9ab4c876be   2 days ago       26MB
```

---

### Step 2 — Tag v1.1.0 for Docker Hub

```bash
docker tag crm-docker-frontend:v1.1.0 shahzaibk10/crm-docker-frontend:v1.1.0
```
Creates the remote registry tag for the new frontend version.

```bash
docker tag crm-docker-frontend:v1.1.0 shahzaibk10/crm-docker-frontend:latest
```
Advances `latest` to point to `v1.1.0`.

---

### Step 3 — Push v1.1.0 to Docker Hub

```bash
docker push shahzaibk10/crm-docker-frontend:v1.1.0
```
Uploads the new frontend image layers to Docker Hub.

```bash
docker push shahzaibk10/crm-docker-frontend:latest
```
Pushes the `latest` tag manifest. Near-instant since layers already uploaded.

---

### Step 4 — Run the Rolling Update on the Frontend Service

```bash
docker service update \
  --image shahzaibk10/crm-docker-frontend:v1.1.0 \
  --update-parallelism 1 \
  --update-delay 10s \
  --update-order start-first \
  crm_frontend
```
Updates the frontend service one replica at a time across all 3 replicas.
At no point are fewer than 3 tasks running — Swarm starts the 4th (`v1.1.0`)
before shutting down the 1st (`v1.0.0`).

> **How Swarm processes this with 3 replicas:**
>
> ```
> Before:
>   frontend.1  v1.0.0  RUNNING  ← serving
>   frontend.2  v1.0.0  RUNNING  ← serving
>   frontend.3  v1.0.0  RUNNING  ← serving
>
> Stage 1 (start-first): 4 tasks briefly active
>   frontend.1  v1.0.0  RUNNING  }
>   frontend.2  v1.0.0  RUNNING  } 3 old tasks still live
>   frontend.3  v1.0.0  RUNNING  }
>   frontend.4  v1.1.0  STARTING ← warming up
>
>   → v1.1.0 passes health check
>   → frontend.1 v1.0.0 SHUTDOWN  (3 tasks remain: 2 old + 1 new)
>
> [10s delay]
>
> Stage 2: frontend.5 v1.1.0 STARTING (3 remain serving)
>   → frontend.2 v1.0.0 SHUTDOWN  (3 tasks: 1 old + 2 new)
>
> [10s delay]
>
> Stage 3: frontend.6 v1.1.0 STARTING
>   → frontend.3 v1.0.0 SHUTDOWN
>
> Done — 3 replicas on v1.1.0, always 3 serving throughout.
> ```

---

### Step 5 — Watch the Rollout Live

```bash
watch -n 2 docker service ps crm_frontend
```
Refreshes task list every 2 seconds. You will see three separate waves —
one new task appearing and one old task shutting down per wave.

What you see during the frontend rollout:

```
ID             NAME            IMAGE                                     NODE      DESIRED STATE   CURRENT STATE
xxxxxxxxxxxx   crm_frontend.1  shahzaibk10/crm-docker-frontend:v1.1.0   manager   Running         Running 8 seconds ago
xxxxxxxxxxxx   crm_frontend.2  shahzaibk10/crm-docker-frontend:v1.0.0   manager   Running         Running 15 minutes ago
xxxxxxxxxxxx   crm_frontend.3  shahzaibk10/crm-docker-frontend:v1.0.0   manager   Running         Running 15 minutes ago
xxxxxxxxxxxx   crm_frontend.1  shahzaibk10/crm-docker-frontend:v1.0.0   manager   Shutdown        Shutdown 8 seconds ago
```

---

### Step 6 — Confirm All Replicas Updated

```bash
docker service ps crm_frontend
```
All running tasks should show `v1.1.0`. Old `v1.0.0` tasks appear as `Shutdown`.

Expected output after a successful update:

```
ID             NAME            IMAGE                                     NODE      DESIRED STATE   CURRENT STATE
xxxxxxxxxxxx   crm_frontend.1  shahzaibk10/crm-docker-frontend:v1.1.0   manager   Running         Running 3 minutes ago
xxxxxxxxxxxx   crm_frontend.2  shahzaibk10/crm-docker-frontend:v1.1.0   manager   Running         Running 2 minutes ago
xxxxxxxxxxxx   crm_frontend.3  shahzaibk10/crm-docker-frontend:v1.1.0   manager   Running         Running 1 minute ago
xxxxxxxxxxxx   crm_frontend.1  shahzaibk10/crm-docker-frontend:v1.0.0   manager   Shutdown        Shutdown 3 minutes ago
xxxxxxxxxxxx   crm_frontend.2  shahzaibk10/crm-docker-frontend:v1.0.0   manager   Shutdown        Shutdown 2 minutes ago
xxxxxxxxxxxx   crm_frontend.3  shahzaibk10/crm-docker-frontend:v1.0.0   manager   Shutdown        Shutdown 1 minute ago
```

Check all five services are healthy:

```bash
docker stack services crm
```

Expected output — all `REPLICAS` columns should show `N/N`:

```
ID             NAME           MODE         REPLICAS   IMAGE                                     PORTS
xxxxxxxxxxxx   crm_backend    replicated   2/2        shahzaibk10/crm-docker-backend:v1.1.0
xxxxxxxxxxxx   crm_frontend   replicated   3/3        shahzaibk10/crm-docker-frontend:v1.1.0
xxxxxxxxxxxx   crm_mongodb    replicated   1/1        mongo:7
xxxxxxxxxxxx   crm_nginx      replicated   2/2        nginx:alpine                              *:80->80/tcp
xxxxxxxxxxxx   crm_redis      replicated   1/1        redis:7-alpine
```

---

### Step 7 — Rollback the Frontend if Something Goes Wrong

```bash
docker service rollback crm_frontend
```
Immediately begins replacing all `v1.1.0` frontend tasks with `v1.0.0`. Swarm
uses the same start-first strategy — users are never left without a frontend.

Watch the rollback:

```bash
watch -n 2 docker service ps crm_frontend
```

Confirm the rollback is complete:

```bash
docker service ps crm_frontend --filter desired-state=running
```
All three running tasks should show `v1.0.0`.

---

## Quick Reference — All Commands at a Glance

```bash
# ── Backend update ─────────────────────────────────────────────────────────────
docker build -t crm-docker-backend:v1.1.0 ./backend

docker tag crm-docker-backend:v1.1.0 shahzaibk10/crm-docker-backend:v1.1.0
docker tag crm-docker-backend:v1.1.0 shahzaibk10/crm-docker-backend:latest

docker push shahzaibk10/crm-docker-backend:v1.1.0
docker push shahzaibk10/crm-docker-backend:latest

docker service update \
  --image shahzaibk10/crm-docker-backend:v1.1.0 \
  --update-parallelism 1 \
  --update-delay 10s \
  --update-order start-first \
  crm_backend

watch -n 2 docker service ps crm_backend          # live watch (Ctrl+C to stop)
docker service ps crm_backend                     # confirm
docker service rollback crm_backend               # rollback if needed

# ── Frontend update ────────────────────────────────────────────────────────────
docker build --build-arg VITE_API_URL=http://localhost -t crm-docker-frontend:v1.1.0 ./frontend

docker tag crm-docker-frontend:v1.1.0 shahzaibk10/crm-docker-frontend:v1.1.0
docker tag crm-docker-frontend:v1.1.0 shahzaibk10/crm-docker-frontend:latest

docker push shahzaibk10/crm-docker-frontend:v1.1.0
docker push shahzaibk10/crm-docker-frontend:latest

docker service update \
  --image shahzaibk10/crm-docker-frontend:v1.1.0 \
  --update-parallelism 1 \
  --update-delay 10s \
  --update-order start-first \
  crm_frontend

watch -n 2 docker service ps crm_frontend         # live watch (Ctrl+C to stop)
docker service ps crm_frontend                    # confirm
docker service rollback crm_frontend              # rollback if needed

# ── Full status check ──────────────────────────────────────────────────────────
docker stack services crm                         # all services + replica counts
docker stack ps crm                               # all individual tasks
```

---

## Learning Notes

### What zero downtime deployment means

A traditional deployment stops the old application and starts the new one.
There is a gap — typically 10–60 seconds — when no instance is running and
every incoming request either fails or queues. Users see errors or a blank page.

Zero downtime deployment means **at least one healthy instance is always running
and accepting traffic** throughout the entire deployment process. Users never
notice that a deployment happened.

The three requirements for zero downtime:
1. **Multiple replicas** — you need at least 2 to update 1 while the other serves
2. **Health checks** — Swarm only sends traffic to confirmed-healthy instances
3. **Graceful shutdown** — the old instance finishes in-flight requests before stopping

With `replicas: 2` for the backend and `order: start-first`, Swarm guarantees
that capacity is never reduced during an update. You briefly have 3 backend
containers running (1 old + 1 transitioning + 1 being confirmed), then settle
back to 2 when both new replicas are confirmed healthy.

---

### How `--update-order start-first` works

Docker Swarm supports two update orders:

**`stop-first` (old default — has downtime):**
```
Step 1: Stop  backend.1 (v1.0.0)  →  now 1 replica serving
Step 2: Start backend.1 (v1.1.0)  →  back to 2 replicas
Step 3: Stop  backend.2 (v1.0.0)  →  now 1 replica serving
Step 4: Start backend.2 (v1.1.0)  →  back to 2 replicas
```
During steps 1 and 3, you have half capacity. With 2 replicas, that means
one instance. With 1 replica, you have zero — complete downtime.

**`start-first` (zero downtime):**
```
Step 1: Start backend.3 (v1.1.0)  →  3 replicas briefly (2 old + 1 new)
Step 2: Health check passes
Step 3: Stop  backend.1 (v1.0.0)  →  back to 2 replicas (1 old + 1 new)
[10s delay]
Step 4: Start backend.4 (v1.1.0)  →  3 replicas briefly
Step 5: Health check passes
Step 6: Stop  backend.2 (v1.0.0)  →  back to 2 replicas (both new)
```
Capacity is **never reduced** — it temporarily increases during the transition.
The health check is the gatekeeper: Swarm will not stop the old container until
the new one responds correctly to the health check endpoint.

> **Important:** `start-first` requires enough memory and CPU headroom to run
> one extra replica during each transition. With `--update-parallelism 1` and
> 2 existing replicas, you temporarily need resources for 3 replicas.

---

### How `--update-parallelism` controls rollout speed

`--update-parallelism N` tells Swarm how many replicas to update **simultaneously**.

| Parallelism | Effect on a 6-replica service |
|---|---|
| `1` | Update 1 at a time → 6 waves → slowest, safest, always 5+ serving |
| `2` | Update 2 at a time → 3 waves → 2× faster, always 4+ serving |
| `3` | Update 3 at a time → 2 waves → 3× faster, always 3+ serving |
| `6` | Update all at once → 1 wave → instant, but 0 old + 0 confirmed new briefly |

For production, `parallelism: 1` is recommended:
- If `v1.1.0` has a crash bug, only 1 replica fails before Swarm stops the rollout
- The failure detection window is `--update-delay` (10s) — you get 10 seconds
  of data from the new replica before committing to the next one
- You have maximum time to catch problems before all replicas are updated

For staging or internal tools where speed matters more than caution:
- `parallelism: 2` or `3` speeds up the rollout significantly

Combined with `--update-delay 10s`:
- With `parallelism 1`, a 6-replica service takes `6 × 10s = 60 seconds` minimum
- With `parallelism 2`, the same service takes `3 × 10s = 30 seconds`

---

### How `docker service rollback` works

`docker service rollback` is Swarm's built-in undo for service updates.

When you run `docker service update --image v1.1.0`, Swarm saves the **previous
service specification** (including the old image `v1.0.0`) in its Raft log.
`docker service rollback` reads that saved specification and runs the update
process in reverse — using the same `start-first` strategy and parallelism.

```
docker service rollback crm_backend

Timeline:
  T+0s:   Start backend.5 (v1.0.0) [start-first]
  T+15s:  backend.5 passes health check
  T+15s:  Stop  backend.3 (v1.1.0)
  T+25s:  Start backend.6 (v1.0.0)
  T+40s:  backend.6 passes health check
  T+40s:  Stop  backend.4 (v1.1.0)
  T+40s:  All replicas back on v1.0.0 ✓
```

Key properties of rollback:
- **One level deep** — Swarm keeps only the last previous state. You can rollback
  once. If you rollback and then rollback again, you get the version you just
  rolled back to (you go back and forth between the two most recent versions).
- **Automatic rollback** — you can configure `--update-failure-action rollback`
  to make Swarm roll back automatically if the health check fails during an update
- **Same zero-downtime guarantees** — rollback uses `start-first` too, so users
  experience no interruption during the rollback itself

---

### Difference between rolling update and blue-green deployment

Both achieve zero downtime but with different trade-offs:

**Rolling update (what this guide implements):**

```
      Before         During wave 1      During wave 2       After
  [v1.0] [v1.0]   [v1.0] [v1.0]     [v1.1] [v1.0]    [v1.1] [v1.1]
                   [v1.1] starting    [v1.1] starting
```

- Gradually replaces old containers with new ones
- At some point, both `v1.0.0` and `v1.1.0` serve production traffic simultaneously
- Requires careful API backward compatibility (old frontend talking to new backend)
- Uses existing infrastructure — no extra nodes needed
- Rollback takes time (runs the update process in reverse)

**Blue-green deployment:**

```
  Blue env (live):    [v1.0] [v1.0] [v1.0]  ← 100% traffic
  Green env (idle):   [v1.1] [v1.1] [v1.1]  ← being tested

                               ↓ switch load balancer

  Blue env (idle):    [v1.0] [v1.0] [v1.0]  ← kept for instant rollback
  Green env (live):   [v1.1] [v1.1] [v1.1]  ← 100% traffic
```

- Maintains two complete identical environments (double the infrastructure cost)
- Traffic switches instantly — the cutover is a single load balancer change
- Both versions NEVER serve traffic at the same time (no API compatibility concerns)
- Rollback is instant — flip the load balancer back to blue
- Expensive but eliminates the "mixed version" problem of rolling updates

| Property | Rolling update | Blue-green |
|---|---|---|
| Cost | No extra infrastructure | 2× infrastructure during deploy |
| Rollback speed | Slow (re-runs the update) | Instant (flip load balancer) |
| Mixed versions serving | Yes — during transition | Never |
| API compatibility needed | Yes | No |
| Complexity | Low | High |
| Best for | Stateless services, frequent deploys | High-stakes releases, database changes |

For this CRM stack, rolling updates are the right choice: stateless backend
and frontend services, frequent deployments, and no budget for double infrastructure.
Blue-green would be appropriate for a major API version change that breaks backward
compatibility with the existing frontend.
