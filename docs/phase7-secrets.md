# Phase 7 — Docker Secrets

> **Prerequisites:** Docker Swarm must be active and secrets must be created.
> Run `docker secret ls` — if you see secrets listed, you are ready.
> If not, run `bash scripts/create-secrets.sh` first.

---

## Step 1 — What secrets look like inside a container

Secrets are mounted as plain text files inside the container at `/run/secrets/`.
Each secret becomes its own file named after the secret.

First, find the name of your running backend container:

```bash
docker ps --filter name=crm --format "table {{.Names}}\t{{.Status}}"
```
Lists all running CRM containers with their current status so you can identify
the backend container name.

Read a secret file directly from inside the container:

```bash
docker exec crm-backend cat /run/secrets/redis_password
```
Prints the value of the `redis_password` secret as stored in the container's
in-memory filesystem. Confirms the secret was mounted correctly.

Read another secret:

```bash
docker exec crm-backend cat /run/secrets/access_token_secret
```
Prints the `access_token_secret` value. Each secret is a separate file.

List every secret file mounted in the container:

```bash
docker exec crm-backend ls -la /run/secrets/
```
Shows all secret files mounted inside the container, their sizes, and
permissions. All files are owned by root with mode `0444` (read-only).

> **Note:** `/run/secrets/` is a `tmpfs` mount — it lives only in RAM.
> Nothing in this directory is ever written to the host disk.
> When the container stops, all secret files disappear instantly.

---

## Step 2 — List all secrets in the Swarm

```bash
docker secret ls
```
Lists every secret stored in this Docker Swarm cluster. Shows the secret ID,
name, and creation timestamp. **The value is never shown** — not even here.

Expected output:

```
ID                          NAME                    DRIVER    CREATED        UPDATED
a1b2c3d4e5f6g7h8i9j0k1l2    access_token_secret               2 hours ago    2 hours ago
b2c3d4e5f6g7h8i9j0k1l2m3    cookie_secret                     2 hours ago    2 hours ago
c3d4e5f6g7h8i9j0k1l2m3n4    mongo_app_password                2 hours ago    2 hours ago
d4e5f6g7h8i9j0k1l2m3n4o5    mongo_app_user                    2 hours ago    2 hours ago
e5f6g7h8i9j0k1l2m3n4o5p6    mongo_db_name                     2 hours ago    2 hours ago
f6g7h8i9j0k1l2m3n4o5p6q7    mongo_root_password               2 hours ago    2 hours ago
g7h8i9j0k1l2m3n4o5p6q7r8    mongo_root_user                   2 hours ago    2 hours ago
h8i9j0k1l2m3n4o5p6q7r8s9    redis_password                    2 hours ago    2 hours ago
i9j0k1l2m3n4o5p6q7r8s9t0    refresh_token_secret              2 hours ago    2 hours ago
```

---

## Step 3 — Inspect a secret (metadata only — value is never shown)

```bash
docker secret inspect redis_password
```
Returns full metadata for the `redis_password` secret as JSON. Shows the secret
ID, name, creation date, and labels. **The actual value is completely absent**
from the output — Docker never exposes secret values through any API.

Example output:

```json
[
  {
    "ID": "h8i9j0k1l2m3n4o5p6q7r8s9t0",
    "Version": { "Index": 42 },
    "CreatedAt": "2025-01-01T10:00:00.000000000Z",
    "UpdatedAt": "2025-01-01T10:00:00.000000000Z",
    "Spec": {
      "Name": "redis_password",
      "Labels": {}
    }
  }
]
```

Notice: no `"Value"` field anywhere. Compare this to environment variables
which appear in plain text inside `docker inspect <container>`.

Inspect a different secret — same result, only metadata:

```bash
docker secret inspect access_token_secret
```
Returns metadata for the JWT signing key. The key value itself is invisible.

Inspect multiple secrets at once:

```bash
docker secret inspect redis_password access_token_secret cookie_secret
```
Returns a JSON array with one entry per secret. Still no values.

---

## Step 4 — Remove a secret

> **Warning:** You cannot remove a secret that is currently in use by a running
> service. Stop or update the service first.

Remove a single secret:

```bash
docker secret rm redis_password
```
Permanently deletes the `redis_password` secret from the Swarm's encrypted
Raft log. This action is immediate and irreversible — there is no recycle bin.

Remove multiple secrets at once:

```bash
docker secret rm access_token_secret refresh_token_secret
```
Deletes both secrets in a single command. Separate names with spaces.

Confirm the secret is gone:

```bash
docker secret ls
```
The removed secret will no longer appear in the list.

> If you see: `Error response from daemon: secret redis_password is in use by the following service: crm_backend`
> — you must remove the secret from the service first (see Step 5 for the
> correct update procedure).

---

## Step 5 — Update a secret (remove and recreate)

Docker secrets are **immutable** — you cannot edit a secret value in place.
To change a secret, you remove the old one and create a new one with the same
name. Running services must also be updated to remount the new secret.

### 5a — Stop the service using the secret

```bash
docker service scale crm_backend=0
```
Scales the backend service to zero replicas, gracefully stopping all containers.
This releases the secret so it can be removed.

### 5b — Remove the old secret

```bash
docker secret rm redis_password
```
Permanently deletes the old `redis_password` value from the Swarm cluster.

### 5c — Create the secret with the new value

```bash
echo "my_new_redis_password_here" | docker secret create redis_password -
```
Creates a new secret named `redis_password` with the updated value. The `-`
reads the value from stdin so the password never appears in shell history.

Confirm the new secret exists:

```bash
docker secret ls
```
You should see `redis_password` listed with a fresh creation timestamp.

### 5d — Restart the service to mount the new secret

```bash
docker service scale crm_backend=1
```
Scales the backend service back up to one replica. Docker mounts the new
secret value into the fresh container at `/run/secrets/redis_password`.

### 5e — Confirm the container has the updated value

```bash
docker exec $(docker ps -qf name=crm-backend) cat /run/secrets/redis_password
```
Prints the secret value from inside the newly started container. Confirm it
matches the new value you set in step 5c.

---

## Quick Reference

```bash
# See what's inside a secret file
docker exec crm-backend cat /run/secrets/redis_password

# List all secrets in the Swarm
docker secret ls

# Inspect secret metadata (value never shown)
docker secret inspect redis_password

# Remove a secret (service must not be using it)
docker secret rm redis_password

# Update a secret — full procedure
docker service scale crm_backend=0
docker secret rm redis_password
echo "new_value_here" | docker secret create redis_password -
docker service scale crm_backend=1
```

---

## Learning Notes

### Docker secrets vs `.env` files

A `.env` file is a plain text file sitting on disk. Any process, any user with
filesystem access, any `cat`, `docker inspect`, or accidental `git add` can
expose every value instantly.

| Property | `.env` file | Docker Secret |
|---|---|---|
| Stored as | Plain text on disk | Encrypted in Raft log |
| Visible in `docker inspect` | **Yes** — full value in plain text | No — name only, value never shown |
| Visible in `ps` / `/proc` | **Yes** — env vars appear in process list | No — accessed only as a file |
| Risk of git leak | **High** — one `git add .` exposes everything | None — never stored in source tree |
| Encrypted at rest | No | **Yes** — AES-256-GCM |
| Revocable without restart | No | **Yes** — `docker secret rm` |
| Access control | None — all processes see all env vars | Only services you explicitly grant |
| Works without Docker Swarm | Yes | No — Swarm required |

The bottom line: `.env` files are a convenience for local development. They are
not a security mechanism. For anything that runs in production and handles real
user data, Docker secrets are the correct tool.

---

### Where secrets are stored in Docker Swarm

When you run `docker secret create`, the value goes through this chain:

1. **Your terminal** sends the value over TLS to the Swarm manager API.
2. **The manager** encrypts the value using AES-256-GCM with a key derived from
   the Swarm's internal PKI (never stored in plaintext anywhere on disk).
3. The **encrypted ciphertext** is written into the **Raft log** — a
   replicated, append-only log that all manager nodes share via the Raft
   consensus protocol. A quorum of managers must acknowledge the write.
4. On disk, manager nodes store only the **encrypted Raft log file**. Even if
   an attacker steals the physical disk, they cannot read the secret without
   the cluster's private encryption key.

When a service task starts on a worker node:
- The manager decrypts the secret **in memory** (never on disk).
- It sends the plaintext over the **mutually-authenticated TLS channel** between
  manager and worker.
- The worker writes it into a `tmpfs` mount inside the container.

---

### How `/run/secrets/` works

`/run/secrets/` is a **tmpfs** filesystem — a virtual filesystem backed entirely
by RAM, not by any physical disk or swap file.

Key properties:
- **Never written to disk** — exists only in the host machine's RAM.
- **Destroyed on container stop** — when the container exits, the RAM is freed
  and the secret is gone. There is no trace left on the host.
- **One file per secret** — secret `redis_password` becomes the file
  `/run/secrets/redis_password`. The file content is the secret value.
- **Read-only** — mounted with permissions `0444`. The application can read the
  file but cannot modify or delete it.
- **Isolated per container** — each container sees only the secrets explicitly
  granted to its service in the Compose / stack file. One service cannot read
  another service's secrets.

Your backend reads secrets with `readSecret("redis_password")` which does:
```
open("/run/secrets/redis_password") → read → trim → return
```
This is a standard file read — no special API, no Docker SDK, no agent.

---

### Why secrets never appear in `docker inspect`

`docker inspect <container>` queries the Docker daemon's API and returns the
container's full metadata as JSON, including its environment variables in plain
text. This is the classic vulnerability of env-var-based secrets:

```bash
docker inspect crm-backend | grep -A5 '"Env"'
# Outputs: ["NODE_ENV=production", "PORT=5000", ...]
# If you stored REDIS_PASSWORD as an env var, it would appear here.
```

Docker secrets work through an entirely different mechanism — they are
**files**, not environment variables. `docker inspect` output includes:

```json
"Secrets": [
  {
    "File": { "Name": "redis_password", "UID": "0", "GID": "0", "Mode": 292 },
    "SecretID": "h8i9j0...",
    "SecretName": "redis_password"
  }
]
```

Only the **name** and **metadata** appear — not the value. The value travels
from the manager to the worker over an encrypted channel and is written directly
into the container's tmpfs. It never passes through the Docker API at all.

---

### When to use secrets vs environment variables

| Use environment variables for | Use Docker secrets for |
|---|---|
| `NODE_ENV=production` | `ACCESS_TOKEN_SECRET` |
| `PORT=5000` | `REFRESH_TOKEN_SECRET` |
| `CLIENT_ORIGIN=https://app.com` | `COOKIE_SECRET` |
| `ACCESS_TOKEN_EXPIRES_IN=15m` | `REDIS_PASSWORD` |
| `MONGO_APP_USER=crm_user` | `MONGO_APP_PASSWORD` |
| `MONGO_DB_NAME=crm_db` | `MONGO_ROOT_PASSWORD` |
| Any value you would put in source code | Any value that grants access to a system |
| Toggles, flags, URLs, usernames | Passwords, tokens, API keys, private keys |

**Simple rule:** If reading the value gives you access to a system, a database,
or the ability to forge authentication tokens — it is a secret. Everything else
can be an environment variable.
