# Phase 4 — Private Docker Registry

> **What you will have after this guide:**
> A password-protected private Docker registry running on `localhost:5001`,
> with your CRM images pushed to it and verifiable via `curl`.
>
> All commands run from the **project root** (`crm-docker/`).

---

## Step 1 — Create the auth directory

```bash
mkdir -p registry/auth
```
Creates the `registry/auth/` folder on your host machine where the credentials
file will live. Docker Compose will mount this folder into the registry container.

---

## Step 2 — Generate htpasswd credentials

```bash
docker run --rm httpd:alpine htpasswd -Bbn admin admin123 > registry/auth/htpasswd
```
Runs the Apache `htpasswd` tool inside a temporary container (removed instantly
after) and writes a bcrypt-hashed credential line for username `admin` /
password `admin123` into `registry/auth/htpasswd`. Nothing is installed on your
machine — the tool runs and disappears.

Confirm the file was created:

```bash
cat registry/auth/htpasswd
```
You should see one line that looks like:
`admin:$2y$05$...` — the `$2y$` prefix means bcrypt hashing is in use.

---

## Step 3 — Start the private registry

```bash
docker compose -f docker-compose.registry.yml up -d
```
Pulls the official `registry:2` image (if not already local) and starts the
registry container in the background on port `5001`.

Confirm it is running and healthy:

```bash
docker compose -f docker-compose.registry.yml ps
```
The `STATUS` column should show `Up` and eventually `(healthy)` once the
health check passes (allow ~15 seconds).

Check the container logs for any startup errors:

```bash
docker logs crm-private-registry
```
A clean start produces no error lines — only the registry's startup messages.

---

## Step 4 — Login to the private registry

```bash
docker login localhost:5001
```
Prompts for credentials. Docker stores the token in `~/.docker/config.json`
so you only need to log in once per machine.

```
Username: admin
Password: admin123
```

Confirm login succeeded:

```bash
cat ~/.docker/config.json
```
You will see a new entry under `"auths"` for `"localhost:5001"` — Docker is
now authenticated and will use these credentials for every push and pull
to this registry.

---

## Step 5 — Tag images for the private registry

Docker image names encode the registry address as a prefix.
`localhost:5001/image-name:tag` tells Docker to push to your local registry
instead of Docker Hub.

### Tag frontend

```bash
docker tag crm-docker-frontend:latest localhost:5001/crm-docker-frontend:v1.0.0
```
Creates a `v1.0.0` alias for the frontend image pointing at your private registry.

```bash
docker tag crm-docker-frontend:latest localhost:5001/crm-docker-frontend:latest
```
Creates the floating `latest` alias for the frontend at your private registry.

### Tag backend

```bash
docker tag crm-docker-backend:latest localhost:5001/crm-docker-backend:v1.0.0
```
Creates a `v1.0.0` alias for the backend image pointing at your private registry.

```bash
docker tag crm-docker-backend:latest localhost:5001/crm-docker-backend:latest
```
Creates the floating `latest` alias for the backend at your private registry.

Confirm all four tags exist locally:

```bash
docker images | grep localhost:5001
```
You should see four rows, all sharing the same Image IDs as the originals —
tags are name pointers, no image data was copied.

---

## Step 6 — Push images to the private registry

### Push frontend

```bash
docker push localhost:5001/crm-docker-frontend:v1.0.0
```
Uploads the frontend image layers to your private registry under tag `v1.0.0`.

```bash
docker push localhost:5001/crm-docker-frontend:latest
```
Pushes the `latest` tag manifest — layers are already uploaded above, so
Docker only sends the tag pointer. Near-instant.

### Push backend

```bash
docker push localhost:5001/crm-docker-backend:v1.0.0
```
Uploads the backend image layers to your private registry under tag `v1.0.0`.

```bash
docker push localhost:5001/crm-docker-backend:latest
```
Pushes the `latest` tag manifest for the backend.

---

## Step 7 — Verify

### List all repositories in the registry

```bash
curl -u admin:admin123 http://localhost:5001/v2/_catalog
```
Calls the registry's catalog API endpoint with your credentials. Returns a JSON
list of every repository (image name) stored in the registry.

Expected response:

```json
{"repositories":["crm-docker-backend","crm-docker-frontend"]}
```

### List tags for the frontend

```bash
curl -u admin:admin123 http://localhost:5001/v2/crm-docker-frontend/tags/list
```
Returns all tags that exist for the frontend image in your private registry.

Expected response:

```json
{"name":"crm-docker-frontend","tags":["latest","v1.0.0"]}
```

### List tags for the backend

```bash
curl -u admin:admin123 http://localhost:5001/v2/crm-docker-backend/tags/list
```
Returns all tags that exist for the backend image in your private registry.

Expected response:

```json
{"name":"crm-docker-backend","tags":["latest","v1.0.0"]}
```

### Pull an image back to confirm it works end-to-end

```bash
docker pull localhost:5001/crm-docker-frontend:v1.0.0
```
Pulls the frontend image from your private registry — proves the push landed
correctly and the registry can serve images.

---

## Quick Reference — All Commands at a Glance

```bash
# Step 1 — Auth directory
mkdir -p registry/auth

# Step 2 — Generate credentials
docker run --rm httpd:alpine htpasswd -Bbn admin admin123 > registry/auth/htpasswd

# Step 3 — Start registry
docker compose -f docker-compose.registry.yml up -d

# Step 4 — Login
docker login localhost:5001
# Username: admin  |  Password: admin123

# Step 5 — Tag frontend
docker tag crm-docker-frontend:latest localhost:5001/crm-docker-frontend:v1.0.0
docker tag crm-docker-frontend:latest localhost:5001/crm-docker-frontend:latest

# Step 5 — Tag backend
docker tag crm-docker-backend:latest localhost:5001/crm-docker-backend:v1.0.0
docker tag crm-docker-backend:latest localhost:5001/crm-docker-backend:latest

# Step 6 — Push frontend
docker push localhost:5001/crm-docker-frontend:v1.0.0
docker push localhost:5001/crm-docker-frontend:latest

# Step 6 — Push backend
docker push localhost:5001/crm-docker-backend:v1.0.0
docker push localhost:5001/crm-docker-backend:latest

# Step 7 — Verify
curl -u admin:admin123 http://localhost:5001/v2/_catalog
curl -u admin:admin123 http://localhost:5001/v2/crm-docker-frontend/tags/list
curl -u admin:admin123 http://localhost:5001/v2/crm-docker-backend/tags/list
```

---

## Stopping and Cleaning Up

Stop the registry (data is preserved in the named volume):

```bash
docker compose -f docker-compose.registry.yml down
```
Stops and removes the container. The `crm-registry-data` volume and all pushed
images are kept on disk — the registry picks up exactly where it left off on
next `up`.

Stop the registry **and delete all stored images**:

```bash
docker compose -f docker-compose.registry.yml down -v
```
The `-v` flag removes the named volume. All image layers stored in the registry
are permanently deleted. Use with caution.

---

## Learning Notes

### What is a private registry and why do companies use it?

A private Docker registry is a server you control that stores and serves Docker
images — identical in function to Docker Hub, but hosted on your own
infrastructure.

**Why companies run their own:**

| Reason | Detail |
|---|---|
| **Privacy** | Source code baked into images never leaves your network. Public Docker Hub exposes every layer to the internet. |
| **Speed** | Pulling from a registry on the same LAN or VPC is 10–100× faster than pulling from Docker Hub over the internet. CI/CD pipelines that pull images dozens of times per day feel this immediately. |
| **No rate limits** | Docker Hub throttles unauthenticated pulls (100/6h) and authenticated free-tier pulls (200/6h). A private registry has no limits. |
| **Compliance** | Industries like finance, healthcare, and government require that software artefacts never leave a controlled environment. HIPAA, SOC 2, and ISO 27001 audits ask about this. |
| **Control** | You decide retention policy, access control, geo-location, and backup strategy. Docker Hub can change pricing or terms at any time. |
| **Air-gapped deployments** | Servers with no internet access can still pull images from a registry on the internal network. |

---

### What is `registry:2`?

`registry:2` is Docker's official open-source implementation of the
[OCI Distribution Specification](https://github.com/opencontainers/distribution-spec)
— the standard API that every Docker-compatible registry must implement
(`/v2/`, `/v2/<name>/tags/list`, `/v2/<name>/manifests/<tag>`, etc.).

It is the same software that powers Docker Hub under the hood, packaged as a
single lightweight Go binary (~26 MB image). The `2` in `registry:2` refers to
the Distribution API version — version 2 is the current standard that all
modern Docker clients speak.

Because it implements the standard spec, every `docker push`, `docker pull`,
`docker login`, and `curl` command that works against Docker Hub works
identically against `registry:2`.

---

### What does htpasswd authentication do?

`htpasswd` is Apache's format for storing username/password pairs in a flat
text file. Each line contains one user:

```
admin:$2y$05$WQ8Is2hFqLTGD1yPvBaOTuYECXRHq0jFMxLz/3sVfIkbcX5TQ4gxe
```

The value after the colon is **not** the plain password — it is the password
run through a one-way hashing algorithm. The `$2y$` prefix identifies
**bcrypt**, the most secure option (`-B` flag in the `htpasswd` command):

- `$apr1$` = MD5 (old, weak — avoid)
- `$2y$` = bcrypt (strong — use this)

When you `docker login`, Docker sends your username and password as an
HTTP Basic Authentication header (`Authorization: Basic base64(user:pass)`).
The registry reads that header, looks up the username in the htpasswd file,
runs the same bcrypt hash over the provided password, and compares the result
to the stored hash. If they match, access is granted. The plain password is
**never stored anywhere** — only the hash.

---

### When to use a private registry vs Docker Hub

| Situation | Use |
|---|---|
| Open-source project, public images | **Docker Hub** — free, globally distributed CDN, maximum discoverability |
| Small team, no sensitive code in images | **Docker Hub** (private repos) — managed for you, no ops burden |
| Images contain proprietary source code | **Private registry** — code never leaves your network |
| CI/CD pulls >200 images/6h | **Private registry** — no rate-limit throttling |
| Servers have no internet access (air-gap) | **Private registry** — only option |
| Regulated industry (HIPAA, PCI, SOC 2) | **Private registry** — required for compliance audit trail |
| Enterprise scale, team access control | **Private registry** (or managed: AWS ECR, GCP Artifact Registry, Azure ACR) |
| Learning / prototyping | **Docker Hub** — zero setup, free tier is enough |

**Rule of thumb:** If you would be uncomfortable with a competitor downloading
your image from Docker Hub, use a private registry.
