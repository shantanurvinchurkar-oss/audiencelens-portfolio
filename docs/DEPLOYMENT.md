# Deployment

AudienceLens deploys as three pieces on free tiers. **Nothing here has been deployed yet**; this guide and the config files are ready for when an owner decides to publish the demo.

| Piece | Host | Config |
|---|---|---|
| Web app (Next.js) | Vercel | Root directory `frontend`; env `NEXT_PUBLIC_API_BASE_URL` |
| API (FastAPI, Docker) | Render web service | `render.yaml` (Blueprint), `backend/Dockerfile` |
| Database (PostgreSQL 16) | Render PostgreSQL | `render.yaml` |

## What the API container does on start

`backend/scripts/start.sh`: apply migrations, seed the synthetic dataset if the database has no reports (about 20 s, once), then serve on `$PORT`. Restarts never wipe data. Hosting platforms' `postgres://` URLs are converted to the psycopg driver automatically.

## Steps

1. **Render (API and database).** In Render, choose New > Blueprint and select this repository. Render reads `render.yaml`, creates the database and the API, and generates `JWT_SECRET`. Set `CORS_ORIGINS` to the Vercel URL from step 2 (you can set it after step 2 and redeploy). Leave `ANTHROPIC_API_KEY` empty for free mock AI mode.
2. **Vercel (web app).** Import the repository, set the root directory to `frontend`, and set `NEXT_PUBLIC_API_BASE_URL` to the Render API URL (for example `https://audiencelens-api.onrender.com`). Deploy.
3. **Check.** Open `<api>/health` (expects `{"status":"ok","database":"ok"}`), then the Vercel URL, and sign in with a demo role. Run the Phase 2 to 5 validation steps in the README.
4. **Measure.** Run `uv run python backend/scripts/measure_latency.py --base <api url>` and record hosted numbers in PERFORMANCE.md before quoting them.

## Free-tier caveats (check current terms before relying on them)

- Free web services sleep when idle; the first request after a sleep can take 30 s or more.
- Free PostgreSQL databases may expire after a fixed period; re-creating one re-seeds automatically on the next API start.
- The API uses about 230 MB of memory after warm-up and seeding peaks at about 180 MB, within a 512 MB instance.

## Running the whole stack in Docker locally

```bash
docker compose --profile full up --build
```

Web on http://localhost:3000, API on http://localhost:8000. Both images were built and run locally on 2026-11-30: the API container migrated and seeded an empty database, skipped seeding on restart, ran as a non-root user, and refused to start in production mode with the development JWT secret; the web container served pages with the security headers.

## Continuous integration

`.github/workflows/ci.yml` runs on pushes to `main` and on pull requests: backend lint and tests against a PostgreSQL service, and frontend lint, type check, format check, tests, and build. On a private repository this uses GitHub Actions minutes from the account's free allowance.
