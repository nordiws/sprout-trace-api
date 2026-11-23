# Phase 4 — Performance Results

**Date:** 2026-11-04
**Scope:** PERF-01 … PERF-07 from `docs/REFACTORING_WORK_PLAN.md`
**Status:** Completed and verified — Phase 5 followed in `docs/PHASE_5_RESULTS.md`

---

## Verification

| Command | Result |
|---|---|
| `npm run format` | completed; no remaining formatting changes |
| `npm run lint:ci` | **pass** — 0 errors, 1 pre-existing `sonarjs/no-duplicate-string` warning |
| `npm run test -- --runInBand` | **pass** — 33/33 suites, 190/190 tests |
| `npm run build` | **pass** |
| `npx prisma validate` | **pass** |
| `npx prisma generate` | **pass** |

The remaining lint warning is the pre-existing non-blocking duplicate-string
notice in `firebase-auth.guard.spec.ts`.

The database-backed E2E suite was not run because it still requires a live
PostgreSQL database and Firebase environment.

---

## Query-count changes

The counts below are the logical Prisma calls/relations per request. They were
verified through repository unit tests rather than live SQL timing.

| Path | Before | After |
|---|---|---|
| `GET /plants` | 2 Prisma calls; each row joined `growthLogs` + 5 detail relations | 2 Prisma calls; only `strain`, `seed`, `harvest` are joined |
| `POST /plants` | 1 write + unbounded growth-log include | 1 write; no growth-log include |
| `PATCH /plants/:id` | 1 write + unbounded growth-log include | 1 write; no growth-log include |
| `GET /plants/:id` | 1 query with all growth logs | 1 query with bounded logs + filtered `_count` |
| `GET /harvests` | 2 Prisma calls; plants + timeline included | 2 Prisma calls; plants only |
| `GET /harvests/:id` | 1 query with all plants + all timeline events | 1 query with bounded plants/timeline + filtered `_count` |
| `POST /harvests`, `PATCH /harvests/:id` | unbounded plants + timeline include | bounded plants/timeline include + filtered `_count` |
| `GET /strains` | 2 Prisma calls; every active plant row loaded | 2 Prisma calls; filtered `_count` only |
| Authenticated request | 1 user `upsert` per request | 1 read; 0 writes in steady state, 1 update only when identity changed, 1 upsert on first login |
| Harvest update/delete/timeline | heavy details query + write | lightweight `findOne` + write |

---

## Implemented items

### PERF-01 — Plant includes trimmed

- `findAllWithStrainSeedHarvest` now includes only `strain`, `seed`, and
  `harvest`.
- Plant create/update return the same light relation set.
- Growth logs are fetched only by `findByIdWithAllLogs`, which now paginates
  them and returns a filtered `_count`.
- Renamed `PlantDTO.fromPlantWithStrainSeedHarvestLogs` to
  `fromPlantWithStrainSeedHarvest` because the list/create/update shape no
  longer contains logs.

### PERF-02 — Harvest list no longer loads timelines

- `HarvestsRepository.findAll` includes active plants (needed by `HarvestDTO`)
  but no longer includes `timeline`.
- Harvest details/create/update keep timeline data, now bounded by pagination.

### PERF-03 — Strain list uses a filtered count

- `StrainsRepository.findAll` uses
  `_count: { select: { plants: { where: { active: true } } } }`.
- `StrainItemDTO.activePlants` reads `_count.plants` instead of loading and
  filtering every plant row.
- Added `StrainWithActivePlantCount` as the list result type.

### PERF-04 — Nested detail collections are bounded

- `GET /plants/:id` accepts:
  - `logsPage` (default `1`)
  - `logsLimit` (default `10`, max `100`)
  - `logsFrom` / `logsTo` (ISO date strings)
- `GET /harvests/:id` accepts:
  - `plantsPage` / `plantsLimit`
  - `timelinePage` / `timelineLimit`
  - `timelineFrom` / `timelineTo`
- Plant details expose `growthLogsPagination`.
- Harvest details expose `plantsPagination` and `timelinePagination`.
- Harvest create/update responses use the same default limits and include
  totals, so they cannot return unbounded nested collections.
- List queries are unchanged except for the removed harvest timeline include.

### PERF-05 — User upsert removed from the steady-state auth path

- `UserService.resolveFromExternalIdentity` now:
  1. reads by `externalId`;
  2. rejects inactive users before writing;
  3. updates only changed `email`/`name` fields;
  4. falls back to `upsertByExternalId` only for first login.
- Added `UserRepository.findByExternalId` and `updateIdentity`.
- Added tests for unchanged users, changed identity, first login, and disabled
  users.

### PERF-06 — Lightweight harvest existence checks

- `HarvestsService.update`, `softDelete`, and `addTimelineEvent` now call
  `harvestsRepository.findOne` instead of the heavy
  `findByIdWithPlantsStrainsTimeline`.
- The details query remains only on `GET /harvests/:id`.

### PERF-07 — Pool configuration and index cleanup

- `PrismaService` passes `max: getDatabasePoolMax()` to the `pg` pool.
- Added optional `DATABASE_POOL_MAX` (default `10`) to env validation and
  `.env.example`.
- Removed the redundant `@@index([id])` from `User` (the primary key already has
  an index).
- Replaced separate `PlantGrowthLog` plant/date indexes with the composite
  `[plantId, date]`.
- Replaced `HarvestTimeline`'s `[harvestId]` index with `[harvestId, date]`.
- Added migration
  `prisma/migrations/20261104120000_phase4_performance_indexes/migration.sql`.

---

## Files added

- `src/plants/dto/plant-details-query.dto.ts`
- `src/harvests/dto/harvest-details-query.dto.ts`
- `prisma/migrations/20261104120000_phase4_performance_indexes/migration.sql`

## Files with notable behavior changes

- `src/plants/repository/plants.repository.ts` — trimmed list/create/update
  includes; paginated details.
- `src/harvests/repository/harvests.repository.ts` — timeline removed from list;
  bounded details and filtered counts.
- `src/strains/repository/strains.repository.ts` — filtered `_count`.
- `src/users/user.service.ts` / `src/users/repository/user.repository.ts` —
  read-before-write identity resolution.
- `src/harvests/harvests.service.ts` — lightweight existence checks.
- `src/prisma/prisma.service.ts` — configurable pool size.
- `prisma/schema.prisma` — index cleanup.

## API additions

- `GET /plants/:id?logsPage=&logsLimit=&logsFrom=&logsTo=`
- `GET /harvests/:id?plantsPage=&plantsLimit=&timelinePage=&timelineLimit=&timelineFrom=&timelineTo=`
- `PlantDetailsDTO.growthLogsPagination`
- `HarvestDetailsDTO.plantsPagination`
- `HarvestDetailsDTO.timelinePagination`

## Not covered

| Item | Reason |
|---|---|
| Live SQL/query-plan measurements | Requires a populated PostgreSQL instance. |
| E2E | Still requires a live PostgreSQL database and Firebase environment. |
| Dropping `Seed.flavorProfile` / `Strain.gennetics` | Destructive migrations; still need a data audit and explicit approval. |
| Dependency vulnerabilities | Existing audit findings were not addressed in this phase. |
| Phase 5 tooling/docs/operations | Not approved yet. |

---

## Recommended next step

Review the Phase 4 diff and verification results. If approved, Phase 5
(tooling, docs, operations) can begin.
