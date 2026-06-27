# Phase 8 — Docker Networking

> **What this guide covers:**
> Every Docker network type explained simply, then a detailed breakdown of
> why this CRM project uses two separate overlay networks for security.

---

## Bridge Network

### What it is

A bridge network is a private internal network created on a **single machine**.
Docker creates a virtual network switch (the "bridge") in the host's kernel.
Containers connected to the same bridge can talk to each other using their
service name as the hostname. Containers on different bridges cannot.

```
  Your machine
  ┌─────────────────────────────────────────────────┐
  │                                                 │
  │   Bridge: crm-network (172.18.0.0/16)           │
  │   ┌──────────────┐      ┌──────────────┐        │
  │   │   backend    │◄────►│   mongodb    │        │
  │   │  172.18.0.2  │      │  172.18.0.3  │        │
  │   └──────────────┘      └──────────────┘        │
  │                                                 │
  └─────────────────────────────────────────────────┘
         │
         │ Port mapping only (e.g. -p 80:80)
         ▼
     Internet / Host
```

### When it is used

Bridge is the **default network driver** and is used with `docker compose up`
for local development. When you define a `docker-compose.yml` without
specifying a driver, Docker automatically creates a bridge network.

### Example from this project

In `docker-compose.prod.yml` (local dev/staging), the network is:

```yaml
networks:
  crm-network:
    driver: bridge
    name: crm-network
```

All five services (nginx, frontend, backend, mongodb, redis) attach to this
one bridge. They can all reach each other by service name. This is fine for
development on a single machine, but offers no security segmentation.

### Key properties

- Works on **one machine only** — cannot span multiple hosts
- Containers get a private IP in a range like `172.18.0.x`
- The host machine can reach containers via port mapping (`-p 8080:80`)
- Containers from different bridges cannot talk to each other

---

## Host Network

### What it is

With the host network, a container **shares the host machine's network stack
directly**. There is no virtual network, no isolation, no NAT — the container
behaves exactly as if its process was running directly on the host.

```
  Your machine (host)
  ┌─────────────────────────────────────────────────┐
  │  Network: 192.168.1.10                          │
  │                                                 │
  │  ┌────────────────────────────────────────────┐ │
  │  │  Container (--network host)                │ │
  │  │  Sees the SAME IP as the host: 192.168.1.10│ │
  │  │  Port 80 on the container = port 80 on host│ │
  │  └────────────────────────────────────────────┘ │
  └─────────────────────────────────────────────────┘
```

### When it is used

- High-performance networking where the overhead of virtual networking matters
- Network monitoring tools that need to see raw host traffic
- Situations where you need a container to listen on specific host ports
  without port mapping

### Trade-offs

| Benefit | Downside |
|---|---|
| Fastest possible networking (no NAT overhead) | Zero isolation — container can access everything on the host network |
| No need for port mapping | Port conflicts: if the host uses port 5000, your container cannot |
| Useful for monitoring/diagnostics | Only works on Linux — ignored on Docker Desktop (Mac/Windows) |
| | Cannot use the Docker DNS (service name resolution) |

### When NOT to use it

Never use host network for production application containers (web servers,
databases, APIs). The complete lack of isolation is a security risk — a
compromised container has full access to the host network.

---

## None Network

### What it is

A container with `--network none` has **no network interface at all** — not
even a loopback (`127.0.0.1`). It is completely cut off from everything,
including other containers and the internet.

```
  ┌──────────────────────────────────┐
  │  Container (--network none)      │
  │                                  │
  │  No eth0.  No lo.  Nothing.      │
  │  Cannot send or receive packets. │
  │                                  │
  └──────────────────────────────────┘
         ✗ Cannot reach internet
         ✗ Cannot reach other containers
         ✗ Cannot reach the host
```

### When it is used

- **Batch processing jobs** that read from a mounted file and write output to
  a volume — no network needed, no network risk
- **Security scanning** — run an untrusted tool inside a container and prevent
  it from sending data out to the internet
- **Cryptographic operations** — sign a JWT, generate a key pair, hash a
  password — anything where you want to guarantee the computation stays offline

---

## Overlay Network

### What it is

An overlay network is a **virtual network that spans multiple physical machines**.
Docker creates a VXLAN tunnel between the Docker hosts, so containers on
different machines can talk to each other using service names — exactly as if
they were on the same machine.

```
  Machine 1 (192.168.1.10)          Machine 2 (192.168.1.11)
  ┌─────────────────────┐            ┌─────────────────────┐
  │  backend.1          │            │  backend.2          │
  │  (10.0.0.3)         │            │  (10.0.0.4)         │
  │         │           │            │         │           │
  │   crm-public-net    │════════════│   crm-public-net    │
  │  (VXLAN tunnel)     │            │  (VXLAN tunnel)     │
  └─────────────────────┘            └─────────────────────┘
         ▲ backend.1 can call "http://mongodb:27017"
         ▲ Docker DNS resolves "mongodb" to the correct IP
           regardless of which physical machine mongodb runs on
```

### Why overlay is required for Swarm

Docker Swarm can schedule containers on any node in the cluster. A bridge
network only connects containers **on the same machine**. If `backend.1` runs
on Machine 1 and `mongodb` runs on Machine 2, a bridge network cannot connect
them.

Overlay networks solve this — they are **cluster-aware** and automatically
route traffic between any two containers in the Swarm, on any node, over an
encrypted VXLAN tunnel.

### How service discovery works (Docker DNS)

This is one of the most useful features of overlay networks:

```
Inside a backend container:

  fetch("http://mongodb:27017/...")
         │
         ▼
  Docker's internal DNS resolver
         │
         ▼
  Looks up "mongodb" in the Swarm service registry
         │
         ▼
  Returns the Virtual IP (VIP) of the mongodb service
  — automatically load-balanced across all healthy replicas
         │
         ▼
  Connection reaches the correct mongodb container
  — even if it moved to a different node since last time
```

**You never need IP addresses.** Every service in a Swarm stack is reachable
by its service name (e.g. `mongodb`, `redis`, `backend`) from any container
on the same overlay network. Docker's built-in DNS handles all the routing.

**VIP load balancing:** If a service has multiple replicas (e.g. `backend` has
2), Docker's DNS returns a single Virtual IP that automatically distributes
requests across all healthy replicas using round-robin. From the caller's
perspective, there is one address — Docker handles the distribution.

---

## Why Two Networks for This Project

### The problem with one network

Putting all five services on a single network (as in `docker-compose.prod.yml`)
means every container can reach every other container:

```
  Single network — everything can reach everything:

  nginx  ◄──────────────────────────────► mongodb
    │                                        │
    ▼                                        ▼
  frontend ◄────────────────────────────► redis
    │
    ▼
  backend
```

If someone finds a way to execute code inside the `nginx` or `frontend`
container (e.g. a path traversal bug, a supply chain attack on the nginx image),
they can immediately connect to `mongodb:27017` or `redis:6379` and read or
corrupt your data — no firewall, no password required at the network level.

### The solution — network segmentation

Phase 8 introduces two separate overlay networks:

```
  ┌─────────────── crm-public-net (overlay) ───────────────┐
  │                                                         │
  │   ┌─────────┐      ┌──────────┐      ┌─────────────┐   │
  │   │  nginx  │─────►│ frontend │      │   backend   │   │
  │   │ 2 repl  │      │ 3 repl   │      │  2 repl     │   │
  │   └────┬────┘      └──────────┘      └──────┬──────┘   │
  │        │                DNS: backend         │          │
  │        └─────────────────────────────────────┘          │
  └──────────────────────────────────────────────────────────┘
                                                │
                              backend is the ONLY bridge
                                                │
  ┌─────────────── crm-private-net (overlay, internal) ─────┐
  │                                                         │
  │              ┌─────────────┐                            │
  │              │   backend   │                            │
  │              │  2 repl     │                            │
  │              └──────┬──────┘                            │
  │                     │                                   │
  │         ┌───────────┴────────────┐                      │
  │         ▼                        ▼                      │
  │   ┌──────────┐           ┌──────────────┐              │
  │   │ mongodb  │           │    redis     │              │
  │   │ 1 repl   │           │   1 repl     │              │
  │   └──────────┘           └──────────────┘              │
  │                                                         │
  └──────────────────────────────────────────────────────────┘

  nginx   → crm-public-net only    ✗ CANNOT reach mongodb or redis
  frontend→ crm-public-net only    ✗ CANNOT reach mongodb or redis
  backend → BOTH networks          ✓ CAN reach everything
  mongodb → crm-private-net only   ✓ Only reachable by backend
  redis   → crm-private-net only   ✓ Only reachable by backend
```

### How it is defined in `docker-stack.yml`

```yaml
networks:
  crm-public-net:
    driver: overlay
    attachable: true   # debug containers can join

  crm-private-net:
    driver: overlay
    internal: true     # blocks all external routing
```

Each service only joins the networks it genuinely needs:

```yaml
nginx:
  networks: [crm-public-net]        # handles user traffic only

frontend:
  networks: [crm-public-net]        # serves static files only

backend:
  networks:
    - crm-public-net   # receives API calls from nginx
    - crm-private-net  # talks to mongodb and redis

mongodb:
  networks: [crm-private-net]       # hidden from the outside world

redis:
  networks: [crm-private-net]       # hidden from the outside world
```

### Security benefit — defence in depth

Two concrete security improvements:

**1. Network-level isolation (even without passwords):**
If Redis had no password, a compromised `nginx` container still could not
connect to `redis:6379` — they are on completely different networks with no
route between them. The isolation is enforced by the Linux kernel's network
namespaces, not by application-layer security.

**2. Blast radius containment:**
If an attacker compromises `nginx` or `frontend`, they can only reach services
on `crm-public-net`. They see `backend`, but that's it. `mongodb` and `redis`
do not even appear to exist — there is no DNS entry, no reachable port, nothing.

The attacker would need to compromise `backend` as a second step to reach the
databases. Each layer they must breach gives your monitoring and alerting more
time to detect and respond.

### Why mongodb and redis are hidden from nginx and frontend

**nginx** is a reverse proxy. Its only job is to receive HTTP requests from the
internet and forward them to `frontend` or `backend`. nginx has no reason to
ever talk to a database. If it could, that would be a capability that serves
no legitimate purpose but could serve an attacker.

**frontend** serves pre-built static files (HTML, CSS, JavaScript). It has no
server-side code, no ORM, no database driver. It cannot execute database queries
even if it tried. Preventing it from even having a network path to the database
removes an entire class of attack surface.

**backend** is the only service that has both:
- The network path to the database (via `crm-private-net`)
- The credentials (via Docker secrets)
- The application code to query the database safely

This is the **principle of least privilege** applied at the network level:
every service can only reach what it actually needs.

---

## Learning Notes

### What happens if you put everything on one network

Every container can connect to every port on every other container — by default,
Docker networks apply no firewall rules between containers within the same
network. This means:

- `nginx` can connect to `mongodb:27017`
- `frontend` can connect to `redis:6379`
- Any future service you add instantly has access to every database

Beyond security, there is also a **naming collision risk**: if you have two
services that happen to listen on the same port (e.g. two different internal
APIs on port 3000), containers on the same network see both of them via DNS
and must use different service names to distinguish them. On separate networks,
the same port number can be used independently.

The rule of thumb: **services that don't need to talk should not be able to
talk.** Use networks to enforce this, not just documentation.

---

### What `internal: true` does

Normally, Docker containers on an overlay network can reach the internet
(outbound connections work fine). This lets containers pull data from external
APIs, download packages, send emails, etc.

`internal: true` removes the default gateway from the network, which means:
- No route to the host machine's network interfaces
- No route to the internet
- **Only** container-to-container communication within that specific network

```
  Without internal:true                With internal:true
  ┌────────────────────┐               ┌────────────────────┐
  │  mongodb container │               │  mongodb container │
  │        │           │               │        │           │
  │  crm-private-net   │               │  crm-private-net   │
  │        │           │               │  (internal=true)   │
  │        ▼           │               │        │           │
  │  default gateway   │               │  NO gateway        │
  │        │           │               │  (route removed)   │
  └────────┼───────────┘               └────────┼───────────┘
           │                                    │
           ▼ CAN reach internet                 ✗ CANNOT reach internet
    api.mongodb.com                       (blocked at kernel level)
    apt.ubuntu.com
```

**Why this matters for databases:** A database server has no legitimate reason
to make outbound internet connections in production. With `internal: true`, even
if a database container is compromised and the attacker tries to exfiltrate data
to an external server, the kernel blocks the outbound connection before it leaves
the machine.

---

### How Docker DNS works inside overlay networks

Every Docker network (bridge, overlay) includes a built-in DNS resolver at
a well-known address (`127.0.0.11` inside every container). This resolver
is managed by the Docker daemon and is automatically updated as containers
start and stop.

**Resolution flow:**

```
  backend container makes a request to "mongodb"

  1. backend's /etc/resolv.conf says: nameserver 127.0.0.11
  2. The DNS query for "mongodb" goes to Docker's resolver
  3. Docker checks the service registry for the current Swarm
  4. "mongodb" resolves to the service's Virtual IP (VIP)
     e.g. 10.0.1.5
  5. The VIP is load-balanced across all healthy mongodb replicas
  6. The TCP connection reaches the correct container
```

**Service names as hostnames:**
The service name in `docker-stack.yml` becomes the DNS hostname. If your
service is named `mongodb`, every other container on the same network can
reach it at `mongodb:27017`. This is why your backend's connection string
uses `mongodb` as the host:

```
mongodb://crm_user:password@mongodb:27017/crm_db
                             ^^^^^^^
                             resolved by Docker DNS
```

**What happens when a container restarts:**
If the `mongodb` container is replaced by Swarm (crash, rolling update), the
new container gets a new private IP, but the VIP stays the same. Other services
do not need to update anything — they keep using `mongodb` and Docker's DNS
always returns the current, healthy VIP.

---

### What `attachable: true` means

By default in Docker Swarm, only services defined in the stack file can join
an overlay network. Standalone containers (ones you start with `docker run`)
are blocked from joining Swarm overlay networks.

`attachable: true` lifts this restriction — it allows standalone containers
to attach to the overlay network. This is primarily useful for:

**Debugging:** You can start a temporary tools container on the same network
as your running services:

```bash
# Start a temporary Alpine container on the public network
docker run --rm -it --network crm_crm-public-net alpine sh

# Inside the container, you can now:
wget -qO- http://backend:5000/api/health
nslookup backend
curl http://nginx:80
```

**One-off jobs:** A database migration script, a data seeding job, or a backup
tool can be run as a standalone container that temporarily joins the private
network to access the database, then exits.

```bash
# Run a one-off migration against the real production database
docker run --rm \
  --network crm_crm-private-net \
  my-migration-image:latest
```

**Security note:** `attachable: true` is appropriate on `crm-public-net` for
debugging. For `crm-private-net` (which holds the databases), `attachable` is
intentionally NOT set — this prevents anyone with Docker access from running
an ad-hoc container that connects directly to the database tier without going
through the backend service.
