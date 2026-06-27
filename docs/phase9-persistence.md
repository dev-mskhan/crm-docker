# Phase 9 — Persistent Storage

> **What this guide proves:**
> Your MongoDB data survives a complete stack removal (`docker stack rm`).
> You will insert a test document, destroy the entire stack, redeploy from
> scratch, and find the document still there — untouched.
>
> All commands run from the **project root** (`crm-docker/`).
> Replace `your_root_password` with your `MONGO_ROOT_PASSWORD` from `.env`.

---

## How volumes are declared in `docker-stack.yml`

The two named volumes are defined at the top level of the stack file:

```yaml
volumes:
  crm-mongodb-data:
    name: crm-mongodb-data   # ← pins the exact name on disk
    driver: local

  crm-redis-data:
    name: crm-redis-data     # ← pins the exact name on disk
    driver: local
```

And referenced in their services:

```yaml
mongodb:
  volumes:
    - crm-mongodb-data:/data/db   # Docker mounts this volume at /data/db

redis:
  volumes:
    - crm-redis-data:/data        # Redis AOF log and RDB snapshot go here
```

> **Why `name:` matters in Swarm:**
> Without `name:`, Docker Swarm automatically prefixes the stack name and
> creates `crm_crm-mongodb-data` instead of `crm-mongodb-data`. With `name:`
> pinned, the volume is always called `crm-mongodb-data` regardless of what
> the stack is named, making it easy to reference in backup scripts, `docker
> volume inspect`, and future deployments.

---

## Step 1 — Check that volumes exist

```bash
docker volume ls
```
Lists every named volume on this Docker host. You should see both CRM volumes
if the stack has been deployed at least once.

Expected output:

```
DRIVER    VOLUME NAME
local     crm-mongodb-data
local     crm-redis-data
```

Filter to see only CRM volumes if you have many:

```bash
docker volume ls --filter name=crm
```
The `--filter name=crm` flag shows only volumes whose name contains "crm".

---

## Step 2 — Insert test data into MongoDB

First, find the name of the running MongoDB container (Swarm generates a
random suffix, so we query for it dynamically):

```bash
docker ps --filter name=crm_mongodb --format "{{.Names}}"
```
Prints the full container name, which looks like `crm_mongodb.1.k7fxyz123abc`.
You need this for the `docker exec` command.

Now insert a test document using `mongosh` inside the container:

```bash
docker exec $(docker ps -qf name=crm_mongodb) \
  mongosh \
  --username admin \
  --password your_root_password \
  --authenticationDatabase admin \
  --eval "db.getSiblingDB('crm_db').test_persistence.insertOne({ message: 'phase 9 persistence test', savedAt: new Date() })"
```
Connects to the MongoDB shell inside the running container and inserts one
document into the `test_persistence` collection of the `crm_db` database.

Expected output:

```
{
  acknowledged: true,
  insertedId: ObjectId('65a1b2c3d4e5f6a7b8c9d0e1')
}
```

Confirm the document is there before you destroy anything:

```bash
docker exec $(docker ps -qf name=crm_mongodb) \
  mongosh \
  --username admin \
  --password your_root_password \
  --authenticationDatabase admin \
  --eval "db.getSiblingDB('crm_db').test_persistence.find().pretty()"
```
Prints every document in the test collection. You should see the one you
just inserted.

Expected output:

```
[
  {
    _id: ObjectId('65a1b2c3d4e5f6a7b8c9d0e1'),
    message: 'phase 9 persistence test',
    savedAt: ISODate('2025-01-01T10:00:00.000Z')
  }
]
```

---

## Step 3 — Remove the entire stack

```bash
docker stack rm crm
```
Stops and removes every container, service, and network in the `crm` stack.
This is the equivalent of wiping the entire running application — every
container is gone within seconds.

Expected output:

```
Removing service crm_backend
Removing service crm_frontend
Removing service crm_mongodb
Removing service crm_nginx
Removing service crm_redis
Removing network crm_crm-public-net
Removing network crm_crm-private-net
```

Wait a few seconds for all containers to stop, then continue.

> **Notice what is NOT in the output:** `crm-mongodb-data` and
> `crm-redis-data` are never mentioned. Docker does not touch named
> volumes during `docker stack rm`. They stay exactly where they are.

---

## Step 4 — Confirm volumes survived

```bash
docker volume ls --filter name=crm
```
Runs the same filter as Step 1 — but now every container is gone.

Expected output (identical to before the stack was removed):

```
DRIVER    VOLUME NAME
local     crm-mongodb-data
local     crm-redis-data
```

Both volumes are still there. The data inside them is untouched. If you
look at the host's filesystem, the raw files are at:
`/var/lib/docker/volumes/crm-mongodb-data/_data/` (Linux host).

Verify no containers are running:

```bash
docker ps
```

Expected output — empty table:

```
CONTAINER ID   IMAGE   COMMAND   CREATED   STATUS   PORTS   NAMES
```

---

## Step 5 — Redeploy the stack

```bash
docker stack deploy -c docker-stack.yml crm
```
Deploys the full stack again from scratch — fresh containers, fresh networks.
The same named volumes are mounted because they still exist on the host.

Expected output:

```
Creating network crm_crm-public-net
Creating network crm_crm-private-net
Creating service crm_mongodb
Creating service crm_redis
Creating service crm_backend
Creating service crm_frontend
Creating service crm_nginx
```

Wait 60–90 seconds for all services to become healthy:

```bash
docker stack services crm
```

Wait until all `REPLICAS` columns show `N/N` (desired = running):

```
ID             NAME           MODE         REPLICAS   IMAGE
xxxxxxxxxxxx   crm_backend    replicated   2/2        crm-docker-backend
xxxxxxxxxxxx   crm_frontend   replicated   3/3        crm-docker-frontend
xxxxxxxxxxxx   crm_mongodb    replicated   1/1        mongo:7
xxxxxxxxxxxx   crm_nginx      replicated   2/2        nginx:alpine
xxxxxxxxxxxx   crm_redis      replicated   1/1        redis:7-alpine
```

---

## Step 6 — Confirm test data is still there

```bash
docker exec $(docker ps -qf name=crm_mongodb) \
  mongosh \
  --username admin \
  --password your_root_password \
  --authenticationDatabase admin \
  --eval "db.getSiblingDB('crm_db').test_persistence.find().pretty()"
```
Queries the same collection from Step 2. Even though the MongoDB container
was completely destroyed and recreated in Steps 3–5, the data survived
because it was stored in the named volume, not inside the container.

Expected output — same document as before, with the same `_id`:

```
[
  {
    _id: ObjectId('65a1b2c3d4e5f6a7b8c9d0e1'),
    message: 'phase 9 persistence test',
    savedAt: ISODate('2025-01-01T10:00:00.000Z')
  }
]
```

If you see this document, persistence is working correctly.

Clean up the test collection when you are done:

```bash
docker exec $(docker ps -qf name=crm_mongodb) \
  mongosh \
  --username admin \
  --password your_root_password \
  --authenticationDatabase admin \
  --eval "db.getSiblingDB('crm_db').test_persistence.drop()"
```
Drops the test collection from the database. Returns `true` on success.

---

## Step 7 — Inspect a volume

```bash
docker volume inspect crm-mongodb-data
```
Returns the full metadata for the volume as JSON. Shows where Docker stores
the actual files on the host filesystem.

Expected output:

```json
[
  {
    "CreatedAt": "2025-01-01T10:00:00Z",
    "Driver": "local",
    "Labels": {
      "com.docker.stack.namespace": "crm"
    },
    "Mountpoint": "/var/lib/docker/volumes/crm-mongodb-data/_data",
    "Name": "crm-mongodb-data",
    "Options": null,
    "Scope": "local"
  }
]
```

The key field is `Mountpoint` — this is the real path on the host where
Docker stores every MongoDB data file. While the MongoDB container is running,
all database writes go here. When the container is removed, the files stay.

Browse the raw data files (requires root on Linux):

```bash
sudo ls /var/lib/docker/volumes/crm-mongodb-data/_data
```
Shows the raw MongoDB data files: `WiredTiger`, `WiredTiger.wt`, `collection-*`,
`index-*` etc. These are the actual binary database files. Do not edit them
directly — they are managed exclusively by MongoDB.

Inspect the Redis volume too:

```bash
docker volume inspect crm-redis-data
```
Shows the same structure. Redis stores its AOF (append-only log) and RDB
snapshot files here, which means Redis data also survives container restarts.

---

## Quick Reference

```bash
# Check volumes
docker volume ls --filter name=crm

# Insert test document
docker exec $(docker ps -qf name=crm_mongodb) \
  mongosh --username admin --password your_root_password \
  --authenticationDatabase admin \
  --eval "db.getSiblingDB('crm_db').test_persistence.insertOne({ message: 'test', savedAt: new Date() })"

# Read test document
docker exec $(docker ps -qf name=crm_mongodb) \
  mongosh --username admin --password your_root_password \
  --authenticationDatabase admin \
  --eval "db.getSiblingDB('crm_db').test_persistence.find().pretty()"

# Destroy the stack (volumes survive)
docker stack rm crm

# Redeploy
docker stack deploy -c docker-stack.yml crm

# Inspect volumes
docker volume inspect crm-mongodb-data
docker volume inspect crm-redis-data

# Nuclear option — delete volumes and ALL data permanently
# docker volume rm crm-mongodb-data crm-redis-data
```

---

## Learning Notes

### Named volumes vs anonymous volumes vs bind mounts

Docker has three ways to persist data. Choosing the wrong one causes data loss.

```
  ┌──────────────────────────────────────────────────────────────────┐
  │  Named volume         Anonymous volume       Bind mount          │
  │  crm-mongodb-data     (random ID)            ./data:/data/db     │
  │                                                                  │
  │  ┌──────────────┐     ┌──────────────┐       ┌──────────────┐   │
  │  │  /var/lib/   │     │  /var/lib/   │       │  ./data/     │   │
  │  │  docker/     │     │  docker/     │       │  (your dir)  │   │
  │  │  volumes/    │     │  volumes/    │       │              │   │
  │  │  crm-mongo./ │     │  a3f9b2c1../ │       │              │   │
  │  └──────────────┘     └──────────────┘       └──────────────┘   │
  └──────────────────────────────────────────────────────────────────┘
```

| Property | Named volume | Anonymous volume | Bind mount |
|---|---|---|---|
| **Name** | You choose: `crm-mongodb-data` | Docker generates: `a3f9b2c1...` | Host path: `./data` |
| **Location** | `/var/lib/docker/volumes/NAME/` | `/var/lib/docker/volumes/ID/` | Wherever you specify |
| **Survives `docker rm`** | Yes | Yes | Yes (host file stays) |
| **Survives `docker stack rm`** | **Yes** | **No** — cleaned up automatically | Yes |
| **Easy to back up** | Yes — path is predictable | No — ID changes every time | Yes |
| **Works in Swarm** | Yes | No | Requires file on every node |
| **Best for** | Production databases | Temp storage inside a service | Config files, source code in dev |

**Rule:** Always use **named volumes** for any data you care about in production.
Never use anonymous volumes (they disappear with `docker-compose down -v` or
`docker stack rm --volumes`). Use bind mounts for development hot-reloading or
for mounting config files.

---

### Why data survives `docker stack rm`

Docker makes a deliberate design choice: **removing a container never deletes
a named volume.**

This is intentional. Here is why:

```
  docker stack rm crm
       │
       ├── Stops and removes:  crm_mongodb container    ✓ removed
       ├── Stops and removes:  crm_redis container      ✓ removed
       ├── Stops and removes:  all other containers     ✓ removed
       ├── Removes:            crm_crm-public-net       ✓ removed
       ├── Removes:            crm_crm-private-net      ✓ removed
       │
       └── Named volumes:      crm-mongodb-data         ✗ NOT touched
                               crm-redis-data           ✗ NOT touched
```

A named volume is a separate object from the containers that use it. Removing
the container that mounted a volume does not imply you want to delete the
volume's data. Docker treats it the same way an operating system treats a
disk — unplugging a USB drive does not erase the data on it.

To permanently delete a named volume and all data inside it:

```bash
docker volume rm crm-mongodb-data
```

Or to delete all unused volumes at once:

```bash
docker volume prune
```

Both of these require explicit, deliberate action. `docker stack rm` never does
either automatically with named volumes.

---

### What `docker volume inspect` shows

`docker volume inspect` returns five important fields:

```json
{
  "Name": "crm-mongodb-data",
  "Driver": "local",
  "Mountpoint": "/var/lib/docker/volumes/crm-mongodb-data/_data",
  "Labels": { "com.docker.stack.namespace": "crm" },
  "Scope": "local"
}
```

| Field | What it means |
|---|---|
| `Name` | The name you gave the volume — matches `name:` in the stack file |
| `Driver` | `local` = stored on this machine's disk. Other drivers: `nfs`, `ebs`, `gcs` for cloud storage |
| `Mountpoint` | The real directory on the host where Docker stores the data. While the container runs, everything written to `/data/db` lands here |
| `Labels` | Metadata tags. `com.docker.stack.namespace: crm` tells you which stack created this volume |
| `Scope` | `local` = this volume only exists on this one machine. `swarm` = available cluster-wide (requires a cluster-aware driver) |

The `Mountpoint` is the most useful field in practice — it tells you exactly
where to look when you want to:
- Back up the database: `sudo tar -czf backup.tar.gz /var/lib/docker/volumes/crm-mongodb-data/_data`
- Check disk usage: `sudo du -sh /var/lib/docker/volumes/crm-mongodb-data/_data`
- Restore from backup: copy files back into the `_data` directory while the container is stopped

---

### Why never store persistent data inside the container layer

A Docker container has a writable layer on top of the read-only image layers.
Any file written inside the container goes into this writable layer.

```
  Image layers (read-only, shared between all containers of same image)
  ┌──────────────────────────────────────────────┐
  │  Layer 3: node:20-alpine → /usr/local/bin/   │
  │  Layer 2: npm install → /app/node_modules/   │
  │  Layer 1: COPY . . → /app/src/               │
  └──────────────────────────────────────────────┘
           +
  Container writable layer (unique per container, lost on removal)
  ┌──────────────────────────────────────────────┐
  │  /data/db/WiredTiger          ← DATA HERE    │
  │  /data/db/collection-0.wt     ← IS LOST      │
  │  /data/db/index-0.wt          ← ON REMOVAL   │
  └──────────────────────────────────────────────┘
```

**Five reasons this causes production disasters:**

1. **Data is lost on container stop/remove.** `docker stack rm`, a crashed
   container, a rolling update — all of these destroy the writable layer and
   everything in it. Your entire database disappears.

2. **Data cannot be shared.** If you run 2 MongoDB replicas, each has its own
   writable layer. They cannot share data. Your two databases immediately
   diverge.

3. **Data cannot be backed up cleanly.** You would need to `docker exec` into
   the container and copy files out — complex, slow, and error-prone. With a
   named volume, you can back up the `_data` directory directly from the host.

4. **Images become huge.** Every byte of database data is baked into the
   container layer. Rolling updates create new images with new data layers.
   Your registry fills up.

5. **`docker inspect` reveals the Mountpoint.** Even if you tried to use the
   writable layer, `docker inspect container` would show you the overlay path,
   which breaks every assumption about consistent file locations.

**The rule is simple:** read-only application code belongs in the image.
Any data that must survive restarts belongs in a named volume.
