# Phase 3 — Contracts & Consistency Results

**Date:** 2026-11-03
**Scope:** IMP-01, IMP-02, IMP-03, IMP-05, IMP-06, IMP-09, IMP-10, IMP-11, IMP-12 from `docs/REFACTORING_WORK_PLAN.md`
**Status:** Implemented and verified — awaiting review before Phase 4

---

## Verification

| Command | Result |
|---|---|
| `npm run format` | completed; no remaining formatting changes |
| `npm run lint:ci` | **pass** — 0 errors, 1 `sonarjs/no-duplicate-string` warning in a spec |
| `npm run test -- --runInBand` | **pass** — 33/33 suites, 175/175 tests |
| `npm run build` | **pass** |
| Swagger plugin output | `_OPENAPI_METADATA_FACTORY` emitted for DTOs in `dist/` |

The remaining lint warning is the pre-existing non-blocking duplicate-string
notice in `firebase-auth.guard.spec.ts`.

---

## Implemented items

### IMP-01 — Repository interfaces now match implementations

- `IStrainsRepository.findAll` returns `StrainWithPlantsHarvests[]` and declares
  `findByIdWithPlants`.
- `IHarvestsRepository.findAll` returns `HarvestWithPlantsStrainsTimeline[]`.
- `IHarvestsTimelineRepository.addEvent` returns `HarvestTimeline`.
- `IPlantsGrowthLogRepository.addGrowthLog` returns `PlantGrowthLog`.
- Added `hasActiveDependents` to the strains, harvests, and seeds repository
  contracts.
- Removed the unused `HarvestWithPlantsTimeline` result type.

### IMP-02 — Response DTO dates and nested entities are consistent

- `SeedItemDTO.createdAt` is now an ISO string.
- `SeedDetailsDTO.processingDate` and `expirationDate` are now ISO strings or
  `null`.
- Added `HarvestTimelineDTO`; `HarvestDetailsDTO.timeline` now contains mapped
  DTOs instead of raw Prisma entities.
- Added `PlantGrowthLogDTO`; `PlantDetailsDTO.growthLogs` now contains mapped
  DTOs with typed nested detail logs.
- Added `PlantGrowthLogWithDetails` to describe the included log relations
  accurately.
- Added mapper coverage in `harvest-timeline.dto.spec.ts`,
  `plant-details.dto.spec.ts`, and `seeds.service.spec.ts`.

### IMP-03 — Swagger is documented

- Enabled the `@nestjs/swagger` CLI plugin in `nest-cli.json`.
- Added `@ApiTags`, `@ApiBearerAuth`, `@ApiOperation`, and response decorators to
  the app, plants, seeds, strains, harvests, media, and metadata controllers.
- Confirmed the plugin emits OpenAPI metadata in the build output.
- **Not exercised live:** generating `/openapi.json` still requires a runnable
  PostgreSQL/Firebase environment.

### IMP-05 — Global error envelope and request logging

- Replaced `PrismaExceptionFilter` with `AllExceptionsFilter`, which handles
  Prisma known-request errors, `HttpException` responses (including validation
  arrays), and unknown errors.
- Every error body now uses:
  `{ statusCode, error, message, path, requestId, timestamp }`.
- Unknown errors return a generic `500` message and do not leak internal details.
- Added `LoggingInterceptor`, registered through `APP_INTERCEPTOR`:
  - reuses an incoming `x-request-id` or generates a UUID;
  - returns the ID in the `x-request-id` response header;
  - logs method, path, status, duration, and request ID.
- Added filter and interceptor specs.

### IMP-06 — Soft-delete policy is defined and enforced

Policy: **block deletion while active dependents exist.**

- `Strain` delete returns `409 Conflict` when active plants or seeds reference it.
- `Harvest` delete returns `409 Conflict` when active plants reference it.
- `Seed` delete returns `409 Conflict` when active plants reference it.
- Implemented `hasActiveDependents` in the three repositories and enforced it in
  the services before writing.
- Added service conflict tests and repository query tests.
- Existing orphaned rows from before this policy are not backfilled or migrated;
  that remains a data-audit task.

### IMP-09 — `CreateHarvestDTO` no longer invents defaults

- `toEntity` no longer sets `createdAt`, `updatedAt`, or `active`; Prisma owns
  those defaults.
- `totalYield` defaults to `null` instead of the magic string `'0 Kg'`.
- Added `create-harvest.dto.spec.ts`.

### IMP-10 — `CreateStrainDTO.dateAdded` type

- Changed from `Date` to `string`, matching `@IsDateString`.
- Updated the service test fixture to pass an ISO string.

### IMP-11 — Duplicate growth-log payloads and `any` contracts

- Domain growth-log DTOs now reuse the validation payload classes
  `MeasurementLogDTO`, `NutrientLogDTO`, `PestLogDTO`, `TrainingLogDTO`, and
  `TreatmentLogDTO`.
- Removed the duplicated anonymous payload shapes.
- Replaced the remaining `Promise<any>` repository return types with concrete
  Prisma types (IMP-01).

### IMP-12 — Dead code and redundant wiring

- Removed redundant `PrismaModule` imports from the plants, seeds, strains,
  harvests, and users feature modules. `PrismaModule` remains global and is
  imported once by `AppModule`.
- The previously noted unused `log` import and double semicolon were already
  removed before this phase.

---

## Files added

- `src/common/filters/all-exceptions.filter.ts`
- `src/common/filters/all-exceptions.filter.spec.ts`
- `src/common/interceptors/logging.interceptor.ts`
- `src/common/interceptors/logging.interceptor.spec.ts`
- `src/harvests/dto/harvest-timeline.dto.ts`
- `src/harvests/dto/harvest-timeline.dto.spec.ts`
- `src/harvests/dto/create-harvest.dto.spec.ts`
- `src/plants/dto/plant-growth-log.dto.ts`
- `src/plants/dto/plant-details.dto.spec.ts`

## Files removed

- `src/common/filters/prisma-exception.filter.ts`
- `src/common/filters/prisma-exception.filter.spec.ts`

## Files with notable behavior changes

- `src/app.module.ts` — global filter/interceptor registration.
- `src/@types/express.d.ts` — `request.id`.
- `src/seeds/dto/seed-item.dto.ts` and `seed-details.dto.ts` — ISO date strings.
- `src/harvests/dto/harvest-details.dto.ts` — mapped timeline DTOs.
- `src/plants/dto/plant-details.dto.ts` — mapped growth-log DTOs.
- `src/strains/strains.service.ts`, `src/harvests/harvests.service.ts`, and
  `src/seeds/seeds.service.ts` — `409` on delete with active dependents.
- `nest-cli.json` — Swagger CLI plugin.

---

## Not covered

| Item | Reason |
|---|---|
| E2E | Still requires a live PostgreSQL database and Firebase environment. |
| Live `openapi.json` snapshot | Requires a runnable DB/Firebase environment; build-time plugin metadata was verified instead. |
| IMP-04 pagination metadata | Deferred; not part of the approved Phase 3 scope. |
| IMP-07 `HarvestType` rename | Deferred to the opt-in data-model phase; requires a migration. |
| IMP-08 numeric normalization | Deferred to the opt-in data-model phase; requires a backfill. |
| Dropping `Seed.flavorProfile` / `Strain.gennetics` | Destructive migrations; need a data audit and explicit approval. |
| Dependency vulnerabilities | The existing audit findings were not addressed in this phase. |
| Backfilling pre-existing orphans | Requires a production data audit; the new policy blocks new orphans. |

---

## Recommended next step

Review the Phase 3 diff and verification results. If approved, Phase 4
(performance, PERF-01 …) can begin.
