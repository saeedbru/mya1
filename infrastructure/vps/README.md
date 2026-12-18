# A1 Platform — VPS Deployment (Ubuntu + Docker Compose)

Single-VPS deployment for `mya1.ir` (canonical) and `myaone.ir` (301 redirect).
Nginx terminates TLS, serves the built frontend, and reverse-proxies to the API gateway / media service.

## Prerequisites on the VPS (raw Ubuntu, once)

```bash
# 1. Update + swap (4 GB RAM safety)
sudo apt update && sudo apt upgrade -y
sudo fallocate -l 1G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

# 2. Docker Engine + Compose plugin
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker "$USER"   # log out/in after

# 3. Certbot + firewall
sudo apt install -y certbot
sudo ufw allow 22/tcp && sudo ufw allow 80/tcp && sudo ufw allow 443/tcp
sudo ufw enable
```

## 1. Get the code onto the VPS

```bash
sudo mkdir -p /opt/a1 && sudo chown "$USER" /opt/a1
git clone <REPO_URL> /opt/a1        # or: rsync from Windows
cd /opt/a1
```

## 2. Create the production env

```bash
cp infrastructure/vps/.env.prod.example backend-new/.env.prod
# edit backend-new/.env.prod:
#   - POSTGRES_PASSWORD / DATABASE_PASSWORD  -> strong shared password
#   - JWT_SECRET                              -> openssl rand -hex 32
nano backend-new/.env.prod
```

## 3. First build + database init (fresh DB)

```bash
cd /opt/a1
./infrastructure/vps/deploy.sh --seed
```

This builds all images, starts Postgres/Redis, runs migrations, seeds, then starts everything.

## 4. Issue TLS certificates (after DNS points at the VPS)

Both `mya1.ir` and `myaone.ir` (plus `www`) must resolve to the VPS IP.

```bash
sudo certbot certonly --webroot -w /var/www/certbot \
  -d mya1.ir -d www.mya1.ir -d myaone.ir -d www.myaone.ir

# reload nginx to pick up the new certs
cd /opt/a1 && docker compose -f infrastructure/vps/docker-compose.prod.yml exec -T web nginx -s reload
```

Auto-renew (certbot installs a systemd timer by default). Add a reload hook:

```bash
echo 'docker compose -f /opt/a1/infrastructure/vps/docker-compose.prod.yml exec -T web nginx -s reload' \
  | sudo tee /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh
sudo chmod +x /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh
```

## 5. Validate

```bash
curl -I https://mya1.ir/                       # 200, valid cert
curl https://mya1.ir/health                    # gateway JSON
curl -I http://myaone.ir/                       # 301 -> https://mya1.ir
docker compose -f infrastructure/vps/docker-compose.prod.yml ps   # all healthy/running
```

Then open `https://mya1.ir` in a browser: SPA loads, login works, real-time messaging connects.

## Reboot persistence

All services use `restart: unless-stopped`; the stack returns after `reboot` with no manual step.

## Common operations

```bash
# logs
docker compose -f infrastructure/vps/docker-compose.prod.yml logs -f api-gateway

# validate and reload nginx after changing nginx.conf
docker compose -f infrastructure/vps/docker-compose.prod.yml exec -T web nginx -t
docker compose -f infrastructure/vps/docker-compose.prod.yml exec -T web nginx -s reload

# restart one service
docker compose -f infrastructure/vps/docker-compose.prod.yml restart core-api

# re-run migrations after pulling new code
docker compose -f infrastructure/vps/docker-compose.prod.yml run --rm migrate

# stop everything (keeps volumes)
docker compose -f infrastructure/vps/docker-compose.prod.yml down
```

## Rollback

```bash
git checkout <previous-commit>
./infrastructure/vps/deploy.sh          # rebuild + migrate (migrations are additive)
```

## Notes

- Postgres/Redis are **not** published to the host; only nginx exposes 80/443.
- Uploads live on the `uploads` named volume, shared by media-service, core-api, gateway (write) and nginx (read at `/uploads`).
- `DB_SSL=false` in `.env.prod` — the bundled Postgres has no TLS. Set `true` only if you front it with a TLS-enabled Postgres.
- `MEDIA_*` blank AWS keys = local disk storage. Fill them only if you switch to S3.