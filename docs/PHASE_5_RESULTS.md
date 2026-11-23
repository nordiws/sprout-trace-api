# Phase 5 — Tooling, Docs, and Operations Results

**Date:** 2026-11-04
**Scope:** TOOL-02 … TOOL-09 from `docs/REFACTORING_WORK_PLAN.md`
**Status:** Completed and verified — Phase 6 followed in
`docs/PHASE_6_RESULTS.md`

---

## Verification

| Command | Result |
|---|---|
| `npm run format` | completed |
| `npm run lint:ci` | **pass** — 0 errors, 1 pre-existing `sonarjs/no-duplicate-string` warning |
| `npm run test -- --runInBand` | **pass** — 33/33 suites, 192/192 tests |
| `npm run test:e2e -- --runInBand` | **pass** — 1/1 suite, 5/5 tests |
| `npm run build` | **pass** |
| `npm run prisma:generate` | **pass** |
| `npm run prisma:validate` | **pass** |
| `npm run db:seed` | **pass** — placeholder seed command executed |
| `npm ci --dry-run --ignore-scripts` | **pass** — lockfile is consistent |
| `docker compose config` | **pass** — Compose file resolves correctly |

The remaining lint warning is the pre-existing non-blocking duplicate-string
notice in `firebase-auth.guard.spec.ts`.

The Docker CLI is installed, but the Docker Desktop daemon was not running, so
`docker compose up -d postgres` could not be executed. A live PostgreSQL/Firebase
integration environment was also unavailable. The mocked E2E suite runs without
either dependency.

---

## Implemented items

### TOOL-02 — CI pipeline

`.github/workflows/ci.yml` now runs:

1. `npm ci`
2. `npm run prisma:generate`
3. `npm run prisma:validate`
4. `npm run lint:ci`
5. `npm run test -- --runInBand`
6. `npm run test:e2e -- --runInBand`
7. `npm run build`

CI uses Node 22 and npm caching. The E2E step uses mocked Prisma and Firebase,
so it needs no database or Firebase secrets.

### TOOL-03 — Prisma and seed scripts

`package.json` now exposes:

- `prisma:generate`
- `prisma:validate`
- `prisma:format`
- `prisma:migrate:dev`
- `prisma:migrate:deploy`
- `prisma:migrate:status`
- `prisma:studio`
- `db:seed`

`prisma.config.ts` points `migrations.seed` at `ts-node prisma/seed.ts`.
`prisma/seed.ts` was a placeholder in Phase 5; Phase 6 replaced it with
realistic idempotent fixtures.

### TOOL-04 — Docker Compose for PostgreSQL

Added `docker-compose.yml` with:

- PostgreSQL 16 (`postgres:16-alpine`)
- `pg_isready` health check
- Persistent named volume
- Configurable `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, and
  `POSTGRES_PORT`
- Defaults matching the local Docker Compose database (`sprout` / `sprout_trace`)

### TOOL-05 — E2E strategy

`test/app.e2e-spec.ts` now builds the full `AppModule` while overriding
`PrismaService` with a mock and mocking `firebase-admin`. The suite mirrors the
runtime global prefix and validation pipe.

Coverage:

- Public greeting route
- Health/readiness success
- Health/readiness `503` when the database ping fails
- Protected route rejects a missing bearer token
- Authenticated paginated plant list happy path

`test/jest-e2e.json` now maps the `src/*` path alias and scopes the test regex to
`test/`.

### TOOL-06 — README

Replaced the Nest boilerplate with project-specific documentation covering:

- Requirements and Node version
- Local setup with Docker Compose
- Environment variables
- Scripts
- API/Swagger entry points
- Testing strategy
- Migration workflow and constraints
- Deployment
- Troubleshooting

The README links to `docs/PROJECT_MAP.md`, the refactoring plan, and the Phase 4
results.

### TOOL-07 — Health endpoint

Added public `GET /api/v1/health`:

- Runs a Prisma `SELECT 1` ping
- Returns `{ "status": "ok", "database": "up" }`
- Returns `503 Service Unavailable` when the ping fails

`GET /api/v1` remains the public liveness/greeting route.

### TOOL-08 — Node pin and package metadata

- Added `.nvmrc` with Node `22`
- Added `engines.node` `>=22.0.0 <27.0.0` and `engines.npm` `>=10.0.0`
- Filled `description` and `author`
- Refreshed `package-lock.json` so the root package metadata matches
  `package.json`

### TOOL-09 — Migration constraint documentation

Documented the historical migration
`20260810211230_linking_harvert_to_plant_growth_log`:

- It adds required `PlantGrowthLog.harvestId` without a default.
- It is only safe against an empty `PlantGrowthLog` table.
- A populated database needs an expand/contract migration: add nullable,
  backfill, then enforce `NOT NULL` and the foreign key.

The README documents the Phase 4 index migration
`20261104120000_phase4_performance_indexes`. It is now applied to the current
Neon database together with the Phase 6 and Phase 7 migrations.

---

## Deferred / known gaps

- Realistic seed fixtures were completed in Phase 6.
- The Compose file validates, but the service was not started during Phase 5
  because the Docker Desktop daemon was not running on that machine.
- Live PostgreSQL/Firebase E2E remains unrun. The CI E2E suite is a mocked smoke
  suite, not a full integration suite.
- Dependency vulnerabilities were not upgraded in Phase 5. Phase 8 re-ran the
  audit: 74 total (2 low, 33 moderate, 35 high, 4 critical); no upgrades were
  applied.
- The Phase 4 index migration was applied to the current Neon database in
  Phase 8 pre-work; see `docs/OPERATIONS.md`.
