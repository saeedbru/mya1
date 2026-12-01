# A1 Platform — Migration to a Single VPS (Ubuntu + Docker Compose)

## Goal
Move the entire A1 microservices platform from local/AWS-oriented setup onto one Ubuntu VPS, served behind a domain with HTTPS, using Docker Compose for orchestration and Nginx as reverse proxy + static frontend server + TLS terminator.

## Current state (facts from repo)
- **Frontend** `frontend-new/`: React + Vite. Dev server on 3007 with a large proxy table (`vite.config.ts`). Production build = `npm run build` → `frontend-new/dist`. Current `frontend-new/Dockerfile` runs the **Vite dev server** (`vite.config.docker.ts`) — not suitable for production.
- **Backend** `backend-new/`: npm workspaces. API Gateway on 3000, auth 3001, core 3002, media 3003, messaging 3004, search 3005, notifications 3006, network 3008. Each service already has a working multi-stage `Dockerfile` (node:20-alpine, builds `shared` + service, runs `node dist/index.js`).
- **Gateway routing** is env-driven: `api-gateway/src/config/routes.config.ts` reads `AUTH_SERVICE_URL`, `CORE_API_URL`, … (falls back to `127.0.0.1`). So in containers these must point at container names.
- **DB/Redis**: `backend-new/docker-compose.yml` already defines `postgres:15-alpine` (db `a1platform`, user `user`) + `redis:7-alpine` with named volumes.
- **Migrations**: `backend-new/shared/database` → `npm run db:migrate` (tsx `migrate.ts`), reads `DATABASE_URL`.
- **Uploads**: media service writes to `MEDIA_UPLOAD_DIR=../../uploads`; gateway proxies `/uploads` and `/media`. Needs a shared volume.
- **HTTPS**: gateway uses `https-enforcement.middleware` + `trust proxy: 1` — works behind Nginx if `X-Forwarded-Proto` is passed.
- **CORS**: gateway `CORS_ORIGIN` (comma-separated). Must be set to the public domain in production.
- **Secrets**: `.env` currently has a dev `JWT_SECRET` and blank AWS keys — must be regenerated for prod.

## Target architecture (single VPS)
```
                 ┌─────────────── VPS (Ubuntu) ───────────────┐
  domain 443 ──► │  nginx (TLS + static dist + reverse proxy)  │
                 │     ├─ /            → frontend dist (static) │
                 │     ├─ /auth,/api,/users,/projects,/posts…  → api-gateway:3000
                 │     ├─ /media,/upload,/uploads              → media-service:3003
                 │     └─ /health,/status,/metrics             → api-gateway:3000
                 │            (all backend via gateway except media)
                 │  api-gateway:3000 ──► auth/core/media/...   │
                 │  postgres:5432, redis:6379 (internal only)  │
                 └─────────────────────────────────────────────┘
```
All containers on one user-defined bridge network; only nginx publishes 80/443. Postgres/Redis/gateway/services stay internal (no host port publish except via nginx).

## Files to create (under `infrastructure/vps/`)
1. `infrastructure/vps/docker-compose.prod.yml` — full stack:
   - `postgres` (named volume `pgdata`, healthcheck, no published port), `redis` (volume `redisdata`, no published port).
   - 8 backend services built from their existing Dockerfiles (`build:` context `../../backend-new`, `dockerfile: services/<x>/Dockerfile` etc.), `restart: unless-stopped`, `env_file: ../../backend-new/.env.prod`, joined to network, `depends_on` postgres/redis healthy.
   - `migrate` one-shot service (same backend image as core) running `npm run db:migrate` before services start (`restart: "no"`).
   - `frontend` built via a new multi-stage `infrastructure/vps/frontend.Dockerfile` (stage 1 `node:20-alpine` → `npm ci && npm run build`; stage 2 `nginx:alpine` copying `dist`). Publishes nothing; nginx serves it OR the same nginx container serves static + proxy (chosen: single `nginx` service mounts built dist + config).
   - `nginx` service (`nginx:1.27-alpine`) publishing `80:80` and `443:443`, volumes: `./nginx.conf`, `./certs` (Let's Encrypt), and the frontend `dist` (via a shared volume populated by the frontend build stage, or build static on host — see decision below).
   - Shared `uploads` volume mounted into media-service (write), core-api (write), and nginx (read at `/uploads`).
2. `infrastructure/vps/nginx.conf` — TLS server block (`server_name mya1.ir www.mya1.ir myaone.ir www.myaone.ir;`), static `root` for SPA with `try_files $uri /index.html`, 301 redirect of `myaone.ir`/`www.*` → `https://mya1.ir`, proxy locations mirroring the Vite proxy table (gateway for everything except `/media`,`/upload`,`/uploads` → media-service; `/uploads` served from shared volume), `client_max_body_size` (e.g. 50m), websocket upgrade headers for messaging/socket.io, `X-Forwarded-Proto https`.
3. `infrastructure/vps/frontend.Dockerfile` — multi-stage build producing static `dist`.
4. `infrastructure/vps/.env.prod.example` — production env template (see below).
5. `infrastructure/vps/deploy.sh` — pull/clone, build, migrate, up -d, reload nginx.
6. `infrastructure/vps/README.md` — exact run order + certbot commands + rollback.

### Production env template (`.env.prod.example`) key overrides vs current `.env`
```
NODE_ENV=production
LOG_LEVEL=info
DATABASE_URL=postgresql://user:<STRONG_PW>@postgres:5432/a1platform
DATABASE_HOST=postgres
REDIS_URL=redis://redis:6379
JWT_SECRET=<GENERATE_64_BYTE_RANDOM>
AUTH_SERVICE_URL=http://auth-service:3001
CORE_API_URL=http://core-api:3002
MEDIA_SERVICE_URL=http://media-service:3003
MESSAGING_SERVICE_URL=http://messaging-service:3004
SEARCH_SERVICE_URL=http://search-service:3005
NOTIFICATIONS_SERVICE_URL=http://notifications-service:3006
NETWORK_SERVICE_URL=http://network-service:3008
CORS_ORIGIN=https://mya1.ir,https://www.mya1.ir,https://myaone.ir,https://www.myaone.ir
FRONTEND_URL=https://mya1.ir
MEDIA_BASE_URL=https://mya1.ir/media
MEDIA_UPLOAD_DIR=/app/uploads
CLOUDWATCH_ENABLED=false
```
Frontend build arg: `VITE_API_BASE_URL=` (empty → same-origin, since nginx routes everything).

## Finalized decisions (confirmed with user)
- **VPS**: Ubuntu (raw) — full install of Docker Engine + Compose plugin + certbot + ufw is part of the plan.
- **Database**: fresh & empty → run `migrate` then `seed` (`npm run db:seed`). No data migration.
- **Specs**: 2 vCPU / 4 GB RAM → run all 8 services + PG + Redis + nginx; add `1 GB` swap to be safe on 4 GB.
- **Static frontend via nginx** (not Vite dev server in Docker). Built in multi-stage `frontend.Dockerfile`; nginx serves it. Single nginx container does TLS + static + proxy.
- **No published DB/Redis ports** (security). Internal compose network only.
- **certbot** runs on host (webroot) to issue `certs/`; host cron auto-renews with `nginx -s reload` hook.

## Remaining inputs needed at execution time (not blocking the plan)
- **Domains**: `mya1.ir` (canonical/primary) and `myaone.ir`. Both served by the same nginx server block (`server_name mya1.ir www.mya1.ir myaone.ir www.myaone.ir;`) and both in the certbot command (`-d mya1.ir -d www.mya1.ir -d myaone.ir -d www.myaone.ir`). `myaone.ir` (and `www.*`) 301-redirects to `https://mya1.ir`.
- **Git remote URL / auth** for cloning on VPS (or rsync from Windows). If no remote, use `scp`/`rsync` of `backend-new`, `frontend-new`, `infrastructure`.
- **AWS/S3 media**: `AWS_*` left blank → media stored on local `uploads` volume. Fill keys only if S3 is required later.

## Execution steps (in order)
1. **VPS prep (host, once — raw Ubuntu):**
   - `apt update && apt upgrade -y`; add `1 GB` swap (4 GB RAM safety).
   - Install Docker Engine + Compose plugin (official convenience script or apt repo) + `certbot`.
   - `ufw` allow 22, 80, 443; `ufw enable`.
   - Point domain A/AAAA records at VPS IP (domain already owned).
2. **Get code onto VPS:** `git clone <repo>` (or rsync `backend-new`, `frontend-new`, `infrastructure`) to `/opt/a1`.
3. **Create `backend-new/.env.prod`** from template; generate `JWT_SECRET` (`openssl rand -hex 32`), set a strong `POSTGRES_PASSWORD`.
4. **First build & DB init (fresh DB):** `docker compose -f infrastructure/vps/docker-compose.prod.yml build` → `... up -d postgres redis` → `... run --rm migrate` (runs `db:migrate`) → `... run --rm migrate npm run db:seed` (fresh DB seed).
5. **Issue TLS cert:** `certbot certonly --webroot -w /var/www/certbot -d mya1.ir -d www.mya1.ir -d myaone.ir -d www.myaone.ir` (or standalone) → place/point `certs/` (symlink `live` into `infrastructure/vps/certs`).
6. **Bring up everything:** `docker compose ... up -d` → `nginx -s reload` inside container after certs present.
7. **Smoke test** (validation below).
8. **Auto-start on reboot:** compose `restart: unless-stopped` everywhere; certbot renew cron + `nginx -s reload` hook.

## Validation
- `docker compose ... ps` → all `healthy`/`running`; `migrate` exited 0.
- `curl -I https://mya1.ir/` → 200, valid cert.
- `curl https://mya1.ir/health` → gateway JSON.
- `curl -X POST https://mya1.ir/auth/login` (valid creds) → 200 + token; wrong creds → 401.
- `curl https://mya1.ir/api/v1/projects` (with token) → 200.
- Upload a file via `/upload/document` then GET `/uploads/<file>` → 200.
- Open `https://mya1.ir` and `https://myaone.ir` in browser: SPA loads, login works, real-time messaging socket connects (check WS upgrade in nginx logs).
- Reboot test: `reboot` → everything returns without manual start.

## Risks / open questions
- **HTTPS enforcement middleware** may redirect if `X-Forwarded-Proto` not set — nginx must set it (included).
- **Uploads path**: container `MEDIA_UPLOAD_DIR=/app/uploads` must match the shared volume mount point in media/core/nginx.
- **4 GB RAM**: 8 Node services + PG + Redis + nginx is tight but workable with 1 GB swap; monitor and bump if OOM.
- **AWS/S3 media**: `AWS_*` blank → local volume storage. Add keys only if S3 needed.
- **Remaining inputs (non-blocking)**: git remote/auth (or rsync path).