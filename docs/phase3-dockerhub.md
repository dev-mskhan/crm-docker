# Phase 3 — Docker Hub Publishing

> **Before you start:** Replace `myfakeusername` with your real Docker Hub username in every command.
> All commands run from any directory — they do not depend on project files.

---

## Step 1 — Login to Docker Hub

```bash
docker login -u myfakeusername
```
Authenticates your terminal session with Docker Hub. Docker will prompt for your password (or an Access Token — recommended over your real password). All subsequent `docker push` commands will use this session.

> **Tip — use an Access Token instead of your password:**
> Docker Hub → avatar (top right) → **Account Settings** → **Security** → **New Access Token** → paste it as the password when prompted. Tokens can be revoked without changing your password.

Confirm you are logged in:

```bash
docker system info | grep Username
```
Shows `Username: myfakeusername` if the login succeeded.

---

## Step 2 — Tag `crm-docker-frontend`

Tag the locally built image with three remote names. These commands are instant — they add name pointers, they do not copy or rebuild anything.

```bash
docker tag crm-docker-frontend:latest myfakeusername/crm-docker-frontend:v1.0.0
```
Creates the tag `myfakeusername/crm-docker-frontend:v1.0.0` pointing to your local frontend image.

```bash
docker tag crm-docker-frontend:latest myfakeusername/crm-docker-frontend:v1.1.0
```
Creates a second tag `v1.1.0` pointing to the exact same image — no duplication on disk.

```bash
docker tag crm-docker-frontend:latest myfakeusername/crm-docker-frontend:latest
```
Creates the floating `latest` tag — this is what `docker pull myfakeusername/crm-docker-frontend` pulls when no version is specified.

Confirm all three tags were created:

```bash
docker images myfakeusername/crm-docker-frontend
```
Lists all local tags for your frontend image. All three should show the same Image ID — proof they are aliases, not copies.

---

## Step 3 — Tag `crm-docker-backend`

Same process for the backend image.

```bash
docker tag crm-docker-backend:latest myfakeusername/crm-docker-backend:v1.0.0
```
Creates the tag `myfakeusername/crm-docker-backend:v1.0.0` pointing to your local backend image.

```bash
docker tag crm-docker-backend:latest myfakeusername/crm-docker-backend:v1.1.0
```
Creates a second tag `v1.1.0` for the backend — same Image ID, no copy.

```bash
docker tag crm-docker-backend:latest myfakeusername/crm-docker-backend:latest
```
Creates the floating `latest` tag for the backend.

Confirm all three tags:

```bash
docker images myfakeusername/crm-docker-backend
```
All three rows should show the same Image ID.

---

## Step 4 — Push All Tags to Docker Hub

Docker pushes image layers only once. Subsequent tags that share the same layers are pushed in seconds because Docker detects the layers already exist on Hub (`Layer already exists`).

### Push frontend

```bash
docker push myfakeusername/crm-docker-frontend:v1.0.0
```
Uploads the frontend image layers to Docker Hub under the `v1.0.0` tag.

```bash
docker push myfakeusername/crm-docker-frontend:v1.1.0
```
Pushes `v1.1.0` — layers already uploaded above, so Docker sends only the new tag manifest. Near-instant.

```bash
docker push myfakeusername/crm-docker-frontend:latest
```
Pushes the `latest` tag manifest. Also near-instant after `v1.0.0` was pushed.

### Push backend

```bash
docker push myfakeusername/crm-docker-backend:v1.0.0
```
Uploads the backend image layers to Docker Hub under `v1.0.0`.

```bash
docker push myfakeusername/crm-docker-backend:v1.1.0
```
Pushes the `v1.1.0` tag — layers reused from the push above.

```bash
docker push myfakeusername/crm-docker-backend:latest
```
Pushes the `latest` tag manifest for the backend.

---

## Step 5 — Verify

### Check via Docker Hub website

Open these URLs in your browser (replace `myfakeusername`):

```
https://hub.docker.com/r/myfakeusername/crm-docker-frontend/tags
https://hub.docker.com/r/myfakeusername/crm-docker-backend/tags
```
You should see three tags (`v1.0.0`, `v1.1.0`, `latest`) listed for each repository with their sizes and push timestamps.

### Check via terminal — pull and inspect

Delete your local tagged copies first so you are genuinely pulling from Hub, not from cache:

```bash
docker rmi myfakeusername/crm-docker-frontend:v1.0.0
```
Removes the local tag so the next pull comes from Docker Hub.

```bash
docker pull myfakeusername/crm-docker-frontend:v1.0.0
```
Downloads the frontend image from Docker Hub — confirms the push was successful.

```bash
docker rmi myfakeusername/crm-docker-backend:v1.0.0
```
Removes the local backend tag.

```bash
docker pull myfakeusername/crm-docker-backend:v1.0.0
```
Downloads the backend image from Docker Hub — confirms the backend push was successful.

Print the pulled image sizes:

```bash
docker images myfakeusername/crm-docker-frontend:v1.0.0
docker images myfakeusername/crm-docker-backend:v1.0.0
```
Displays repository, tag, image ID, creation date, and size for each image pulled from Hub.

---

## Quick Reference — All Commands at a Glance

```bash
# Login
docker login -u myfakeusername

# Tag frontend
docker tag crm-docker-frontend:latest myfakeusername/crm-docker-frontend:v1.0.0
docker tag crm-docker-frontend:latest myfakeusername/crm-docker-frontend:v1.1.0
docker tag crm-docker-frontend:latest myfakeusername/crm-docker-frontend:latest

# Tag backend
docker tag crm-docker-backend:latest myfakeusername/crm-docker-backend:v1.0.0
docker tag crm-docker-backend:latest myfakeusername/crm-docker-backend:v1.1.0
docker tag crm-docker-backend:latest myfakeusername/crm-docker-backend:latest

# Push frontend
docker push myfakeusername/crm-docker-frontend:v1.0.0
docker push myfakeusername/crm-docker-frontend:v1.1.0
docker push myfakeusername/crm-docker-frontend:latest

# Push backend
docker push myfakeusername/crm-docker-backend:v1.0.0
docker push myfakeusername/crm-docker-backend:v1.1.0
docker push myfakeusername/crm-docker-backend:latest
```

---

## Learning Notes

### What is Docker Hub and why does it exist?

Docker Hub is Docker's official cloud registry — a central store where Docker images are uploaded, versioned, and downloaded from. Think of it as GitHub, but for container images instead of source code.

Without a registry, a built image exists only on the machine that built it. Docker Hub solves the distribution problem: one engineer builds once, and any server, CI runner, teammate, or cloud instance anywhere in the world can pull and run that exact image with a single `docker pull` command.

Docker Hub also hosts official images (`node`, `nginx`, `mongo`, `redis`, etc.). When you write `FROM node:20-alpine` in a Dockerfile, Docker silently pulls from `docker.io/library/node:20-alpine` — Hub is the default registry for every `docker pull` and `FROM` instruction that has no explicit registry prefix.

---

### What does `docker tag` actually do?

`docker tag` does **not** copy the image. It does not build anything, duplicate any layer, or use meaningful disk space.

A Docker image is identified internally by a SHA-256 content digest — a hash of all its layers. A "tag" is simply a human-readable alias that maps a `name:version` string to that digest. Tagging is the equivalent of creating a symlink or a Git branch pointer.

```
Before tagging:
  crm-docker-frontend:latest  →  sha256:5e9ab4c876be...

After tagging:
  crm-docker-frontend:latest              →  sha256:5e9ab4c876be...
  myfakeusername/crm-docker-frontend:v1.0.0  →  sha256:5e9ab4c876be...
  myfakeusername/crm-docker-frontend:v1.1.0  →  sha256:5e9ab4c876be...
  myfakeusername/crm-docker-frontend:latest  →  sha256:5e9ab4c876be...
```

All four names point to the same image. `docker images` will show the same Image ID for all of them. `docker tag` is instantaneous regardless of how large the image is.

---

### Why publish multiple versions? (Rollback strategy)

Pinning explicit version tags (`v1.0.0`, `v1.1.0`, …) gives you three critical production capabilities:

**Rollback** — If `v1.1.0` ships a bug that breaks production, you revert instantly without rebuilding anything:
```bash
docker pull myfakeusername/crm-docker-backend:v1.0.0
docker service update --image myfakeusername/crm-docker-backend:v1.0.0 crm_backend
```
Without version tags, the old image may no longer exist on Hub and you cannot roll back.

**Auditability** — You can always answer "which exact binary was running in production on Tuesday at 3am?" because the version tag is pinned in your deployment manifest and maps to an immutable image digest.

**Canary deployments** — You can run `v1.0.0` on 90% of servers and `v1.1.0` on 10% simultaneously to validate the new version before full rollout.

---

### Difference between `:latest` and `:v1.0.0`

| | `:v1.0.0` | `:latest` |
|---|---|---|
| **Immutable?** | Yes — once pushed, never changes | No — overwritten on every new push |
| **Safe in production?** | Yes — always the same binary | Risky — silently changes on next deploy |
| **Use in manifests?** | Yes — `image: myfakeusername/app:v1.0.0` | Avoid — use only for local dev and demos |
| **Rollback possible?** | Yes — pull the exact version | No — previous `:latest` is gone |
| **Meaning** | "This specific release" | "Whatever was pushed most recently" |

**Best practice:** CI/CD pipelines tag and push both `:vX.Y.Z` and `:latest` on every release. Production deployment files always pin `:vX.Y.Z`. Developers use `:latest` locally for convenience.

If you push a new image without tagging it as `:v1.x.x` and only update `:latest`, you lose the ability to reference that exact version later — it becomes anonymous and eventually garbage-collected.
