# Phase 5 — Docker Swarm

> **What you will have after this guide:**
> A production Docker Swarm stack running all five CRM services across
> 9 containers (3 frontend + 2 backend + 2 nginx + 1 mongodb + 1 redis),
> with secrets encrypted in the Swarm cluster and zero plaintext credentials
> anywhere in the environment.
>
> All commands run from the **project root** (`crm-docker/`).

---

## Step 1 — Initialize Docker Swarm

```bash
docker swarm init
```
Turns this Docker host into a single-node Swarm cluster. The current machine
becomes the **manager node** — it stores the Raft log (where secrets live),
schedules tasks, and accepts `docker stack` commands.

Verify Swarm is active:

```bash
docker info | grep "Swarm"
```
Outputs `Swarm: active` when initialization succeeded. Also shows the node
role: `Is Manager: true`.

> **If you get "could not choose an IP address to advertise":**
> Specify the interface manually:
> ```bash
> docker swarm init --advertise-addr 127.0.0.1
> ```

---

## Step 2 — Create Docker Secrets

Each command pipes a value directly into Docker's encrypted secret store.
The value **never touches disk** — it goes straight into the Swarm's
AES-256-GCM encrypted Raft log. Replace the values with your real credentials.

```bash
echo "admin" | docker secret create mongo_root_user -
```
Creates the secret named `mongo_root_user` with the MongoDB root username.

```bash
echo "your_mongo_root_password" | docker secret create mongo_root_password -
```
Creates the secret for the MongoDB root password (used only for initial setup).

```bash
echo "crm_user" | docker secret create mongo_app_user -
```
Creates the secret for the MongoDB application username.

```bash
echo "your_mongo_app_password" | docker secret create mongo_app_password -
```
Creates the secret for the MongoDB application password (used by the backend).

```bash
echo "crm_db" | docker secret create mongo_db_name -
```
Creates the secret for the MongoDB database name.

```bash
echo "your_redis_password" | docker secret create redis_password -
```
Creates the secret for the Redis server password.

```bash
echo "your_access_token_secret_min_32_chars" | docker secret create access_token_secret -
```
Creates the secret used to sign and verify JWT access tokens.

```bash
echo "your_refresh_token_secret_min_32_chars" | docker secret create refresh_token_secret -
```
Creates the secret used to sign and verify JWT refresh tokens.

```bash
echo "your_cookie_secret_min_16_chars" | docker secret create cookie_secret -
```
Creates the secret used to sign HTTP cookies (must be at least 16 characters).

> **Tip — avoid shell history leaking secrets:**
> ```bash
> # Read from a file instead of echoing
> printf "%s" "$(cat .env | grep ACCESS_TOKEN_SECRET | cut -d= -f2)" \
>   | docker secret create access_token_secret -
> ```
> Or use `read -s` to type values without them appearing in terminal:
> ```bash
> read -s SECRET_VAL && echo "$SECRET_VAL" | docker secret create cookie_secret -
> ```

---

## Step 3 — Create Docker Configs

Docker configs store non-sensitive configuration files in the Swarm Raft log
so they are available on every node without copying files manually.

```bash
docker config create nginx_conf ./nginx/nginx.conf
```
Stores the nginx reverse-proxy configuration in the Swarm. The `nginx` service
tasks will mount this file at `/etc/nginx/nginx.conf` on startup.

```bash
docker config create mongo_init ./mongo-init/init.js
```
Stores the MongoDB initialization script. The `mongodb` service mounts this
at `/docker-entrypoint-initdb.d/init.js` so it runs on first database startup.

---

## Step 4 — Verify Secrets and Configs

```bash
docker secret ls
```
Lists every secret stored in this Swarm cluster. You should see all 9 secrets.
Values are **never shown** — only names, IDs, and creation timestamps.

Expected output:

```
ID                          NAME                    DRIVER    CREATED
xxxxxxxxxxxxxxxxxxxxxxxxxxxx access_token_secret               just now
xxxxxxxxxxxxxxxxxxxxxxxxxxxx cookie_secret                     just now
xxxxxxxxxxxxxxxxxxxxxxxxxxxx mongo_app_password                just now
xxxxxxxxxxxxxxxxxxxxxxxxxxxx mongo_app_user                    just now
xxxxxxxxxxxxxxxxxxxxxxxxxxxx mongo_db_name                     just now
xxxxxxxxxxxxxxxxxxxxxxxxxxxx mongo_root_password               just now
xxxxxxxxxxxxxxxxxxxxxxxxxxxx mongo_root_user                   just now
xxxxxxxxxxxxxxxxxxxxxxxxxxxx redis_password                    just now
xxxxxxxxxxxxxxxxxxxxxxxxxxxx refresh_token_secret              just now
```

```bash
docker config ls
```
Lists the two Docker configs. You should see `nginx_conf` and `mongo_init`.

---

## Step 5 — Deploy the Stack

```bash
docker stack deploy -c docker-stack.yml crm
```
Deploys the entire CRM stack to the Swarm under the name `crm`. Docker reads
the stack file, creates the overlay network, and schedules all service tasks
(containers) on available nodes. Services start in the background — the command
returns immediately.

Expected output:

```
Creating network crm_crm-overlay
Creating service crm_mongodb
Creating service crm_redis
Creating service crm_backend
Creating service crm_frontend
Creating service crm_nginx
```

Wait 60–90 seconds for all services to become healthy, then proceed to Step 6.

---

## Step 6 — Check Deployment Status

```bash
docker stack ps crm
```
Lists every task (individual container) running in the `crm` stack. Shows which
node each task is running on, its current state, and any errors.

Expected output when fully running:

```
ID             NAME              IMAGE                    NODE      DESIRED STATE   CURRENT STATE
xxxxxxxxxxxxx  crm_frontend.1    crm-docker-frontend      manager   Running         Running 45 seconds ago
xxxxxxxxxxxxx  crm_frontend.2    crm-docker-frontend      manager   Running         Running 44 seconds ago
xxxxxxxxxxxxx  crm_frontend.3    crm-docker-frontend      manager   Running         Running 44 seconds ago
xxxxxxxxxxxxx  crm_backend.1     crm-docker-backend       manager   Running         Running 42 seconds ago
xxxxxxxxxxxxx  crm_backend.2     crm-docker-backend       manager   Running         Running 41 seconds ago
xxxxxxxxxxxxx  crm_nginx.1       nginx:alpine             manager   Running         Running 30 seconds ago
xxxxxxxxxxxxx  crm_nginx.2       nginx:alpine             manager   Running         Running 29 seconds ago
xxxxxxxxxxxxx  crm_mongodb.1     mongo:7                  manager   Running         Running 60 seconds ago
xxxxxxxxxxxxx  crm_redis.1       redis:7-alpine           manager   Running         Running 58 seconds ago
```

If any task shows `CURRENT STATE: Failed` or `Rejected`, check its logs:

```bash
docker service logs crm_backend
```
Streams the logs from all `crm_backend` tasks combined. Replace `crm_backend`
with the service name that has errors.

---

## Step 7 — Check Service Summary

```bash
docker stack services crm
```
Shows one row per **service** (not per task), with replica counts, image names,
and exposed ports. The `REPLICAS` column shows `ready/desired` — all services
are healthy when both numbers match.

Expected output:

```
ID             NAME           MODE         REPLICAS   IMAGE                    PORTS
xxxxxxxxxxxxx  crm_backend    replicated   2/2        crm-docker-backend
xxxxxxxxxxxxx  crm_frontend   replicated   3/3        crm-docker-frontend
xxxxxxxxxxxxx  crm_mongodb    replicated   1/1        mongo:7
xxxxxxxxxxxxx  crm_nginx      replicated   2/2        nginx:alpine             *:80->80/tcp
xxxxxxxxxxxxx  crm_redis      replicated   1/1        redis:7-alpine
```

When all `REPLICAS` show `N/N` (desired = running), the stack is fully up.

Open `http://localhost` in your browser — the CRM application is live.

---

## Useful Ongoing Commands

Scale a service up or down:

```bash
docker service scale crm_backend=3
```
Adds a third backend replica. Swarm starts the new task and load-balances
across all three immediately. No downtime.

Roll out a new image version:

```bash
docker service update --image crm-docker-backend:v1.1.0 crm_backend
```
Updates the backend image one task at a time (`parallelism: 1`), starting the
new version before stopping the old one (`order: start-first`). Zero downtime.

Remove the entire stack (keeps volumes):

```bash
docker stack rm crm
```
Stops and removes all containers, services, and the overlay network. Named
volumes (`crm-mongodb-data`, `crm-redis-data`) are preserved — data is safe.

Leave Swarm mode (single-node teardown):

```bash
docker swarm leave --force
```
Dissolves the Swarm. All secrets and configs are permanently deleted. Use only
when you want to completely reset.

---

## Quick Reference — All Setup Commands

```bash
# Step 1 — Init Swarm
docker swarm init

# Step 2 — Create 9 secrets
echo "admin"                                | docker secret create mongo_root_user -
echo "your_mongo_root_password"             | docker secret create mongo_root_password -
echo "crm_user"                             | docker secret create mongo_app_user -
echo "your_mongo_app_password"              | docker secret create mongo_app_password -
echo "crm_db"                               | docker secret create mongo_db_name -
echo "your_redis_password"                  | docker secret create redis_password -
echo "your_access_token_secret_min_32"      | docker secret create access_token_secret -
echo "your_refresh_token_secret_min_32"     | docker secret create refresh_token_secret -
echo "your_cookie_secret_min_16"            | docker secret create cookie_secret -

# Step 3 — Create 2 Docker configs
docker config create nginx_conf ./nginx/nginx.conf
docker config create mongo_init ./mongo-init/init.js

# Step 4 — Verify
docker secret ls
docker config ls

# Step 5 — Deploy
docker stack deploy -c docker-stack.yml crm

# Step 6 — Check tasks
docker stack ps crm

# Step 7 — Check services
docker stack services crm
```

---

## Learning Notes

### What is Docker Swarm vs Docker Compose?

| Feature | Docker Compose | Docker Swarm |
|---|---|---|
| **Purpose** | Run containers on one machine | Orchestrate containers across many machines |
| **Command** | `docker compose up` | `docker stack deploy` |
| **File** | `docker-compose.yml` | `docker-stack.yml` (same format, extra `deploy:` keys) |
| **Scaling** | `--scale` flag (manual) | `replicas:` key (declarative, automatic) |
| **Self-healing** | No — crashed container stays dead | Yes — Swarm restarts failed tasks |
| **Load balancing** | No built-in | Yes — built-in VIP routing mesh |
| **Secrets** | `.env` files (plain text) | Encrypted Raft log, tmpfs mount |
| **Zero-downtime deploy** | No | Yes — `order: start-first` |
| **Multi-node** | No | Yes — manager + worker nodes |
| **Use case** | Local development | Production, staging |

Docker Compose is for **one developer, one machine**.
Docker Swarm is for **one team, many machines**.

---

### What are manager and worker nodes?

A Docker Swarm cluster is made of **nodes** — individual machines running Docker.

**Manager nodes:**
- Store the Raft log (contains all secrets, configs, service definitions, cluster state)
- Make scheduling decisions: "task X should run on node Y"
- Accept `docker stack deploy`, `docker service`, `docker secret` commands
- Use the Raft consensus algorithm: a quorum (majority) of managers must agree on every write
- Recommended: odd number of managers (1, 3, 5) — a 3-manager cluster survives 1 manager failure

**Worker nodes:**
- Receive task assignments from managers
- Pull images and run containers
- Report task health back to managers
- Cannot accept management commands directly
- Can be added or removed without downtime: `docker swarm join --token ... IP:2377`

In this single-node setup, the one machine is both manager and worker — it runs
all containers AND makes all scheduling decisions. This is fine for development
and small production deployments.

```
                  ┌─────────────────────┐
                  │   Manager Node      │
                  │  (this machine)     │
                  │  ┌─────────────┐    │
                  │  │  Raft Log   │    │  ← secrets live here (encrypted)
                  │  │  (state DB) │    │
                  │  └─────────────┘    │
                  │  ┌──┐ ┌──┐ ┌──┐    │
                  │  │C1│ │C2│ │C3│    │  ← containers (tasks)
                  │  └──┘ └──┘ └──┘    │
                  └─────────────────────┘
```

---

### What are replicas and why does frontend need 3?

A **replica** is one running instance of a service. Setting `replicas: 3` tells
Swarm to keep exactly 3 containers running for that service at all times.

**Why frontend needs 3:**

1. **Availability** — if one frontend container crashes, 2 others keep serving
   users while Swarm starts a replacement. With 1 replica, a crash causes
   ~30 seconds of downtime while the container restarts.

2. **Capacity** — 3 replicas can handle 3× the concurrent requests compared
   to 1. Swarm's routing mesh round-robins incoming connections across all 3.

3. **Rolling updates** — with `order: start-first`, Swarm starts a new
   `v1.1.0` replica BEFORE stopping an old `v1.0.0` replica. With 3 replicas,
   during an update you temporarily have 4 running — always at least 3 serving.

**Why mongodb and redis stay at 1:**

Databases are **stateful** — their data is stored in a volume on a specific
node. If Swarm schedules replica 2 on a different node, it gets an empty
database. True database scaling requires Mongo replica sets (3 mongod processes
with leader election) or Redis Cluster — which are separate configurations
beyond this stack.

---

### What does an overlay network do?

A bridge network (what `docker-compose up` creates) connects containers on
**one machine** using Linux network namespaces. Container A talks to container B
via `172.17.0.x` — addresses that only exist on that host.

An **overlay network** creates a virtual network that **spans multiple hosts**
using VXLAN tunneling:

```
  Node 1 (192.168.1.10)          Node 2 (192.168.1.11)
  ┌──────────────────────┐       ┌──────────────────────┐
  │  backend.1           │       │  frontend.1           │
  │  10.0.0.3            │       │  10.0.0.5             │
  │         ↕ VXLAN tunnel over physical network ↕       │
  │  crm-overlay         │───────│  crm-overlay          │
  └──────────────────────┘       └──────────────────────┘
```

From inside any container, `http://backend:5000` resolves to a **virtual IP**
(VIP) that Swarm load-balances across all healthy `backend` replicas — regardless
of which physical node they run on. The container does not know or care.

Traffic between containers on the overlay network is **encrypted by default**
(IPSec/AES-128) when Swarm is configured with `--opt encrypted` (or you can
enable it per-network). Without encryption, VXLAN traffic is readable on the
physical network between hosts.

---

### What happens when a container crashes in Swarm?

This is where Swarm fundamentally differs from plain Docker Compose:

```
1. Container crashes (OOM, process exit, bug, etc.)
   ↓
2. Docker daemon on that node reports task state: FAILED
   ↓
3. Swarm manager detects the failure (within seconds)
   ↓
4. Manager applies restart_policy:
     condition: on-failure
     delay: 10s
     max_attempts: 3
   ↓
5. New task is scheduled (may be on same or different node)
   ↓
6. New container starts, health check begins
   ↓
7. After start_period + healthcheck passes → state: Running
   ↓
8. Service is back to desired replica count — automatically
```

With `restart: unless-stopped` in plain docker-compose, the container restarts
but only on the same machine. If the machine itself fails, everything is down.

In Swarm with multiple nodes:
- If a **container** crashes → new container starts on same or another node
- If a **node** crashes → Swarm reschedules ALL that node's tasks onto surviving nodes
- If a **manager** crashes → other managers elect a new leader (Raft quorum)

This self-healing is the entire reason Swarm exists. A 3-node Swarm with 3
frontend replicas can lose 1 node and immediately reschedule the lost replica
onto a surviving node — users experience no downtime.
