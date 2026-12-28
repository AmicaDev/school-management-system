# Deployment guide — GitHub, Vercel (frontend) and Supabase (database & storage)

```
GitHub repo ──► Vercel     builds /frontend  → https://your-app.vercel.app     (static React PWA)
            ├─► Supabase   PostgreSQL + Storage + project config (supabase/config.toml)
            └─► API Host   runs /backend Dockerfile connected to Supabase PostgreSQL
```

Vercel hosts the React PWA frontend. **Supabase** provides the managed PostgreSQL database, connection pooler, and Storage bucket (`school-media`). Because Django/Gunicorn is a long-running Python WSGI application (and Supabase hosts Postgres, Storage, Auth, and Deno Edge Functions rather than a Python WSGI server), run the `backend/Dockerfile` container on your chosen Docker/Python host pointing `SUPABASE_DB_URL` (or `DATABASE_URL`) at your Supabase PostgreSQL instance.

## 1. Publish the repository to GitHub (PowerShell)
This project is already a Git repository. Review its current branch, history, changes, and remote before pushing; do not reinitialize it or stage ignored local data.

```powershell
git status --short --branch
git branch --show-current
git --no-pager log -5 --oneline --decorate
git remote -v
git ls-remote --heads origin
```

The configured repository is `https://github.com/AmicaDev/school-management-system.git`. Push only when the remote is empty or local `main` is a safe fast-forward:

```powershell
git push -u origin main
```

`.env` files are git-ignored. `.github/workflows/ci.yml` runs backend tests (PostgreSQL) and the frontend build on every push.

## 2. Set up Supabase (PostgreSQL & Storage)
1. Create a project in [Supabase](https://supabase.com/dashboard).
2. Under **Project Settings → Database → Connection string**, copy your PostgreSQL URI:
   - **Direct / Session Pooler (port `5432`)** — recommended for running `manage.py migrate` and normal Django workloads.
   - **Transaction Pooler (port `6543`)** — supported automatically: `backend/config/settings.py` sets `CONN_MAX_AGE=0` and `DISABLE_SERVER_SIDE_CURSORS=True` when port `6543` or `DATABASE_POOLER_MODE=transaction` is used.
3. Under **Storage**, create a bucket named `school-media` (matching `supabase/config.toml`; allowed MIME types: `image/png`, `image/jpeg`, `image/webp`, max 2 MiB for school/hero images).
4. Record your Supabase environment variables for the backend:
   - `SUPABASE_DB_URL` (or `DATABASE_URL`) → Supabase PostgreSQL URI
   - `DATABASE_SSL_REQUIRE=True` (also enabled automatically for `*.supabase.co` / `*.supabase.com` hosts)
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET=school-media`
   - Optional S3-compatible storage credentials: `SUPABASE_S3_ENDPOINT_URL`, `SUPABASE_S3_REGION`, `SUPABASE_S3_ACCESS_KEY_ID`, `SUPABASE_S3_SECRET_ACCESS_KEY`
5. Apply committed Django migrations against Supabase PostgreSQL:
   ```powershell
   Set-Location backend
   $env:SUPABASE_DB_URL = "<your-supabase-session-or-direct-uri>"
   python manage.py migrate --noinput
   ```

## 3. Deploy the Django API container
Build and run `backend/Dockerfile` on any Docker/container host with:
- `DJANGO_SECRET_KEY` (strong random secret)
- `DJANGO_DEBUG=False`
- `DJANGO_ENVIRONMENT=production`
- `BACKEND_PUBLIC_HOST` (your backend's public domain, e.g. `api.yourschool.org`)
- `SUPABASE_DB_URL` (or `DATABASE_URL`) and `SUPABASE_URL` / keys from step 2
- `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, `FRONTEND_URL` → your Vercel URL (no trailing slash)
- `AUTO_MAKEMIGRATIONS=False` (migrations are committed and applied via `migrate`)
- `SERVE_MEDIA=True` (if serving uploaded media directly from Django rather than Supabase Storage/CDN)
- `WEB_CONCURRENCY=1` (when running without `REDIS_URL` so maintenance-mode state is shared)
- First start only: `BOOTSTRAP_ADMIN_USERNAME`, `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` (and optionally `BOOTSTRAP_DEVELOPER_*`). **Delete these variables after the first successful start.**

Verify the health endpoint:
`https://<your-backend-host>/api/v1/developer/status/` → `{"maintenance": false, ...}`.

## 4. Deploy the frontend on Vercel
1. Vercel → **Add New Project** → import the repository → set **Root Directory** to `frontend` (`frontend/vercel.json` configures Vite build, SPA fallback, caching, and security headers; a root-level `vercel.json` is also provided).
2. In `frontend/vercel.json` (and root `vercel.json`), replace `YOUR_BACKEND_HOST` in the `/api/v1/*` and `/media/*` routes with your deployed backend hostname (no trailing slash).
3. Do not set `VITE_API_BASE_URL` to a separate domain in Vercel production builds when using the same-origin proxy. Optional public Supabase vars (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) may be set if needed — **never** expose `SUPABASE_SERVICE_ROLE_KEY` in frontend env vars.
4. Deploy, then ensure `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, and `FRONTEND_URL` on the backend match your Vercel URL exactly.

### Developer dashboard: administrator accounts
After deploying the backend and applying migrations, sign in as a developer and open **Admin accounts**. This API is enabled only when `DJANGO_DEBUG=False`, `DJANGO_ENVIRONMENT=production`, and Django is connected to a Supabase PostgreSQL host (`*.supabase.co` or `*.supabase.com`). It cannot modify local or development databases.

All management actions are audited. Django Admin remains at `https://<your-backend-host>/django-admin/`.

## 5. Migrations
Keep `AUTO_MAKEMIGRATIONS=False` in production. Validate migrations locally with `python manage.py makemigrations --check --dry-run`. Commit new migrations alongside model changes and apply them with `python manage.py migrate --noinput`.

## 6. Docker on your own server (PowerShell)
Run `Copy-Item .env.example .env`, populate `DJANGO_SECRET_KEY`, `SUPABASE_DB_URL` (or local `DATABASE_*`), `DJANGO_DEBUG=False`, `DJANGO_ALLOWED_HOSTS`, and `CORS_ALLOWED_ORIGINS`, then:
```powershell
docker compose -f docker-compose.prod.yml up -d --build
```
Put TLS (Caddy/Traefik/certbot) in front. Create initial users via `BOOTSTRAP_*` or:
```powershell
docker compose -f docker-compose.prod.yml exec backend python manage.py create_initial_user --role ADMIN --username ... --email ...
```

## 7. Production checklist
- `DJANGO_DEBUG=False`, `DJANGO_ENVIRONMENT=production`, unique `DJANGO_SECRET_KEY`, correct `DJANGO_ALLOWED_HOSTS` / `BACKEND_PUBLIC_HOST` / CORS origins.
- Verify Supabase database backups / PITR and configure persistent Storage (`school-media`) for uploaded media.
- With several web workers, set `REDIS_URL` so maintenance mode and caching are shared.
- Configure a real SMTP `EMAIL_BACKEND` for password-reset emails.
- Bump `VERSION` in `frontend/public/sw.js` when shipping a new frontend release.
