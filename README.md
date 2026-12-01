# Sprout Trace API

Backend REST API for tracking cannabis strains, seeds, plants, growth logs, and
harvests.

Built with **NestJS 11**, **Prisma 7**, **PostgreSQL**, **Firebase Auth**, and
**Cloudinary**.

- Full architecture and conventions: [`docs/PROJECT_MAP.md`](docs/PROJECT_MAP.md)
- Refactoring status and history: [`docs/REFACTORING_WORK_PLAN.md`](docs/REFACTORING_WORK_PLAN.md)
- Latest performance work: [`docs/PHASE_4_RESULTS.md`](docs/PHASE_4_RESULTS.md)
- Tooling and operations: [`docs/PHASE_5_RESULTS.md`](docs/PHASE_5_RESULTS.md)
- Data-model normalization: [`docs/PHASE_6_RESULTS.md`](docs/PHASE_6_RESULTS.md)
- Traceability model: [`docs/PHASE_7_RESULTS.md`](docs/PHASE_7_RESULTS.md)
- Operations and migrations: [`docs/OPERATIONS.md`](docs/OPERATIONS.md)
- Phase 8 plan: [`docs/PHASE_8_PLAN.md`](docs/PHASE_8_PLAN.md)
- Phase 8 results: [`docs/PHASE_8_RESULTS.md`](docs/PHASE_8_RESULTS.md)

---

## Requirements

- Node.js **22** (see `.nvmrc`; `package.json` accepts Node 22–26)
- npm **10+**
- PostgreSQL 16 (Docker Compose is provided)
- Firebase project credentials
- Cloudinary account

## Quick start

```bash
# 1. Use the pinned Node version (nvm/nvm-windows)
nvm use

# 2. Install dependencies
npm ci

# 3. Create your local environment file
cp .env.example .env
# Windows PowerShell: Copy-Item .env.example .env

# 4. Start PostgreSQL
docker compose up -d postgres

# 5. Generate the Prisma client and apply migrations
npm run prisma:generate
npm run prisma:migrate:dev

# 6. Start the API in watch mode
npm run start:dev
```

`.env.example` intentionally uses a generic `DATABASE_URL` placeholder so the
same template works with any PostgreSQL provider. For the local Compose database,
set:

```text
postgresql://sprout:sprout@localhost:5432/sprout_trace?schema=public
```

The API listens on `http://localhost:3000` by default.

- Swagger UI: `http://localhost:3000/swagger-ui`
- OpenAPI JSON: `http://localhost:3000/openapi.json`
- Liveness: `GET http://localhost:3000/api/v1`
- Readiness: `GET http://localhost:3000/api/v1/health`

All business routes are prefixed with `/api/v1` and require a Firebase Bearer
token unless marked `@Public()`.

```bash
curl http://localhost:3000/api/v1/health
# { "status": "ok", "database": "up" }
```

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `DATABASE_POOL_MAX` | No | `pg` pool size; default `10` |
| `SEED_DEMO_DATA` | No | Set to `true` to allow `db:seed` in production |
| `FIREBASE_PROJECT_ID` | Yes | Firebase Admin project ID |
| `FIREBASE_CLIENT_EMAIL` | Yes | Firebase Admin client email |
| `FIREBASE_PRIVATE_KEY` | Yes | Firebase Admin private key |
| `CLOUDINARY_CLOUD_NAME` | Yes | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Yes | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Yes | Cloudinary API secret |
| `CLOUDINARY_UPLOAD_URL` | Yes | Cloudinary upload endpoint |
| `PORT` | No | HTTP port; default `3000` |
| `CORS_ORIGINS` | No | Comma-separated allowlist. When unset, all origins are allowed outside production |
| `POSTGRES_USER` | No | Docker Compose only; default `sprout` |
| `POSTGRES_PASSWORD` | No | Docker Compose only; default `sprout` |
| `POSTGRES_DB` | No | Docker Compose only; default `sprout_trace` |
| `POSTGRES_PORT` | No | Docker Compose host port; default `5432` |

The app fails fast at boot when a required variable is missing or invalid.

## Local PostgreSQL

```bash
docker compose up -d postgres
docker compose ps
```

For the Compose service, use:

```text
postgresql://sprout:sprout@localhost:5432/sprout_trace?schema=public
```

`.env.example` is generic by design, so replace its `DATABASE_URL` placeholder
with the URL above when using Docker Compose. Stop the container with
`docker compose down`. Add `-v` to remove the database volume as well.

## Scripts

| Command | Purpose |
|---|---|
| `npm run start:dev` | Start NestJS in watch mode |
| `npm run start:prod` | Run the compiled build |
| `npm run build` | Compile to `dist/` |
| `npm run format` | Format `src/`, `test/`, and `scripts/` with Prettier |
| `npm run lint` | Lint and auto-fix |
| `npm run lint:ci` | Lint without fixes (CI) |
| `npm run test` | Unit tests |
| `npm run test:watch` | Unit tests in watch mode |
| `npm run test:cov` | Unit tests with coverage |
| `npm run test:e2e` | E2E smoke tests with mocked Prisma/Firebase |
| `npm run prisma:generate` | Generate the Prisma client |
| `npm run prisma:validate` | Validate the Prisma schema |
| `npm run prisma:validate-constraints` | Validate all unvalidated PostgreSQL check constraints |
| `npm run prisma:format` | Format the Prisma schema |
| `npm run prisma:migrate:dev` | Apply/create development migrations |
| `npm run prisma:migrate:deploy` | Apply committed migrations (CI/production) |
| `npm run prisma:migrate:status` | Show migration status |
| `npm run prisma:studio` | Open Prisma Studio |
| `npm run db:seed` | Run idempotent demo fixtures |

`db:seed` runs idempotent demo fixtures from `prisma/seed.ts`: a demo user,
two strains, two seed batches, two harvests, two seed-provenanced plants,
growth logs, and harvest timeline events. It refuses to run when
`NODE_ENV=production` unless `SEED_DEMO_DATA=true` is set explicitly. Do not run
it against a shared database without explicit approval; it creates demo data.

## Testing

```bash
npm run test -- --runInBand
npm run test:e2e -- --runInBand
```

- Unit tests are colocated as `*.spec.ts` under `src/`.
- E2E tests live in `test/` and use a mocked Prisma service and mocked Firebase
  Admin, so they do not need a database or Firebase credentials.
- The E2E suite covers the public greeting, health/readiness, auth rejection, and
  one authenticated list happy path.

For a real integration environment, use a disposable PostgreSQL database and a
Firebase test project or emulator, then replace the mocked E2E module.

## Database migrations

Use committed migrations everywhere:

```bash
# Development: create a migration after changing prisma/schema.prisma
npm run prisma:migrate:dev -- --name <migration_name>

# CI / staging / production: apply committed migrations only
npm run prisma:migrate:deploy
```

Do not use `prisma db push` against production.

### Migration constraint

Migration `20260810211230_linking_harvert_to_plant_growth_log` adds a required
`PlantGrowthLog.harvestId` column without a default. It is only safe against an
empty `PlantGrowthLog` table. On a populated database, use an expand/contract
migration instead:

1. Add the column as nullable.
2. Backfill `harvestId` from the related plant/harvest.
3. Enforce `NOT NULL` and add the foreign key.

The Phase 4 index migration is
`20261104120000_phase4_performance_indexes`. It is applied to the current Neon
database (`sprout-trace-prd`) together with the Phase 6 and Phase 7 migrations.
Use `npm run prisma:migrate:status` to verify any environment before deploying.

### Phase 6 numeric migration

`20261104130000_phase6_numeric_normalization_and_harvest_type` renames the
`HarvestType` values and converts the legacy text fields to numeric columns. It
parses the first numeric token, converts values containing `kg` to grams, and
stores unparseable values as `NULL`. It is applied to the current Neon database.
For any new environment, validate it against a disposable PostgreSQL 16 database
and take a backup before applying it. Unit conventions are documented in
[`docs/PHASE_6_RESULTS.md`](docs/PHASE_6_RESULTS.md).

### Phase 7 traceability migration

`20261107120000_phase7_traceability_model` makes plants seed-provenanced, removes
`Plant.strainId`, adds `PlantPropagationType` and clone lineage, makes growth
logs harvest-scoped, drops the stored germination and legacy columns, and adds
seed uniqueness and data-integrity constraints.

The migration is intentionally strict. It aborts when:

- a plant's denormalized `strainId` differs from its seed's `strainId`;
- a plant-attributed growth log points at a plant from another harvest;
- duplicate `[userId, inscriptionCode]` or
  `[userId, strainId, batchNumber]` seeds exist.

Resolve those rows before applying it. The new range/ordering checks are added as
`NOT VALID`; after applying the migration, run:

```bash
npm run prisma:validate-constraints
```

The migration and all 26 check constraints are validated on the current Neon
database. A fresh database needs the same post-deploy validation step. See
[`docs/PHASE_7_RESULTS.md`](docs/PHASE_7_RESULTS.md) and
[`docs/OPERATIONS.md`](docs/OPERATIONS.md).

### Phase 10 image migration

`20261130120000_phase10_plant_image_public_id` adds the nullable
`Plant.imagePublicId` column. It is additive and needs no backfill. Replaced and
soft-deleted Cloudinary assets are deleted by the API; that deletion is
irreversible. See [`docs/PHASE_10_RESULTS.md`](docs/PHASE_10_RESULTS.md).

### Phase 11 settings migration

`20261130130000_phase11_user_settings` adds the `UserSettings` table. It is
additive and needs no backfill; users without a row read defaults. See
[`docs/PHASE_11_RESULTS.md`](docs/PHASE_11_RESULTS.md).

### Phase 12 account deletion migration

`20261201120000_phase12_user_deleted_at` adds the nullable `User.deletedAt`
column. It is additive and needs no backfill. `DELETE /users/me` soft-deletes
the account, anonymizes the identity, deletes the settings row, and cleans up
Cloudinary and Firebase best-effort. See
[`docs/PHASE_12_RESULTS.md`](docs/PHASE_12_RESULTS.md).

## API contract notes

- `HarvestType` values are `PHOTOPERIOD` and `AUTOFLOWER`.
- Every enum value is available from `GET /api/v1/metadata/enums`; timeline
  events are also available from `GET /api/v1/metadata/harvest-timeline-events`.
- `Strain.thc`/`cbd` are numeric percentages.
- `Seed.harvestYear` and `Seed.daysTillHarvest` are integers.
- `Seed` identifiers are unique by `[userId, inscriptionCode]` and
  `[userId, strainId, batchNumber]`.
- `Seed` germination is derived: responses expose `germinatedCount` (active
  seed-propagated plants) and a computed `germinationRate`; clones are excluded.
- `Harvest.totalYield` is manually entered in grams. Harvest details add computed
  `plantYieldTotal` (sum of active plant dry weights) and `yieldDifference`.
  Completed harvests require `totalYield`.
- `Plant.seedId` and `Plant.harvestId` are required. `seedId`, `harvestId`,
  `propagationType`, and `motherPlantId` are immutable after creation.
- A plant's strain is derived through `Plant.seed.strain`; there is no
  `Plant.strainId`.
- `Plant.imagePublicId` is optional and must use the `plants/<userId>/` prefix.
  `GET /media/signature/:folder` returns a folder scoped to the authenticated
  user as `<folder>/<userId>`.
- `Plant.propagationType` is `SEED` or `CLONE`. Clones require
  `motherPlantId`; seed-grown plants cannot reference a mother.
- `GET /users/me` returns the profile plus settings. `PATCH /users/me` updates
  `name` and `telephone`; a profile name survives later Firebase token syncs.
  `PATCH /users/me/settings` updates the five preference fields. `null` is
  rejected for `name` and every settings field.
- `DELETE /users/me` requires a token with `auth_time` no older than 5 minutes.
  It soft-deletes and anonymizes the account, returns `204`, and later requests
  with the same identity return `403`.
- Growth logs are harvest-scoped. `harvestId` is required and `plantId` is
  optional. Use `POST`/`GET /harvests/:id/growth-logs` for harvest-level logs;
  responses include `scope` (`PLANT` or `HARVEST`).
- Paginated responses include `page`, `limit`, `total`, `totalPages`, `hasNext`,
  and `hasPrevious`. `totalPages` is `0` for an empty result set.
- `Plant.wetWeight`/`dryWeight` are numeric grams, `temperature` is Celsius,
  `humidity` is a percentage, and `ec` is mS/cm.
- Growth-log detail measurements and harvest drying/curing fields are numeric.
- `Seed.flavorProfile` and `Strain.gennetics` were dropped; use `Seed.flavor`
  and `Strain.genetics`.

## Deployment

```bash
npm ci
npm run prisma:generate
npm run build
npm run prisma:migrate:deploy
npm run start:prod
```

Set `DATABASE_POOL_MAX` based on the database connection limit and the number of
API instances. The default is `10` per instance.

## Troubleshooting

| Symptom | Check |
|---|---|
| Boot fails with missing environment variables | Compare `.env` with `.env.example` |
| `P1001` / connection refused | Is PostgreSQL running? Check `DATABASE_URL` and `docker compose ps` |
| Prisma client missing or stale | Run `npm run prisma:generate` |
| `prisma migrate dev` reports drift | Inspect `npm run prisma:migrate:status`; do not reset a shared database |
| Windows npm scripts cannot spawn `/bin/bash` | Set `npm_config_script_shell` to your bash path for the session |
