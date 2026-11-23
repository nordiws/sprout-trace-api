# Phase 2 — Correctness Hotfixes Results

**Date:** 2026-11-03
**Scope:** BUG-01 through BUG-13 from `docs/REFACTORING_WORK_PLAN.md`
**Status:** Completed and verified — Phase 3 followed in `docs/PHASE_3_RESULTS.md`

---

## Verification

| Command | Result |
|---|---|
| `npm run format` | completed; no remaining formatting changes |
| `npm run lint:ci` | **pass** — 0 errors, 2 `sonarjs/no-duplicate-string` warnings in specs |
| `npm run test -- --runInBand` | **pass** — 29/29 suites, 155/155 tests |
| `npm run build` | **pass** |

The two lint warnings are non-blocking duplicate-string notices in test fixtures
(`firebase-auth.guard.spec.ts`, `seeds.service.spec.ts`).

---

## Implemented items

### BUG-01 — Plant creation with omitted health

- `CreatePlantDTO.toEntity` now defaults `health` to `PlantHealth.GOOD` when the
  client omits it.
- Added `create-plant.dto.spec.ts` covering the default and an explicit value.

### BUG-02 — Seed flavor split

- `flavor` is now the canonical field across seed responses.
- `SeedItemDTO` exposes `flavor` and reads `entity.flavor`; it no longer exposes
  `flavorProfile`.
- `SeedDetailsDTO` inherits the single `flavor` field and no longer maps
  `flavor` into `flavorProfile`.
- **Deferred:** the nullable `Seed.flavorProfile` column remains in the schema.
  Dropping it is a destructive migration and needs a production data audit plus
  explicit approval.

### BUG-03 — Seed update mapping

- Already fixed in Phase 1: `SeedsService.update` maps `strainId` to
  `strain: { connect: { id: strainId } }` and verifies ownership first.
- The existing regression test remains in `seeds.service.spec.ts`.

### BUG-04 — Strain creation drops profile fields

- `CreateStrainDTO.toEntity` now maps `effects`, `terpenes`, and `medicalUses`.
- Added `create-strain.dto.spec.ts`.

### BUG-05 — Generic errors and missing delete checks

- `SeedsService.findOne` and `StrainsService.findOne` now throw
  `NotFoundException`.
- `SeedsService.softDelete` and `StrainsService.softDelete` check existence
  before writing and return `404` for missing/inactive records.
- Updated service specs with not-found and delete-path coverage.

### BUG-06 — Missing growth-log payloads

- Every growth-log type now requires its matching payload:
  `@IsDefined()` + `@IsNotEmptyObject()` under the existing type-specific
  `@ValidateIf`.
- `PlantGrowthLogDTOFactory` throws `BadRequestException` for unsupported types.
- Added `create-plant-growth.dto.spec.ts` covering missing, empty, and valid
  payloads for all five log types; updated the factory spec.

### BUG-07 — Stale test/format baseline

- Completed in Phase 0: formatting, stale fixture fixes, unused import cleanup,
  and `lint:ci`/CI skeleton.

### BUG-08 — Prisma pool shutdown

- `PrismaService` stores the `pg.Pool` and calls `pool.end()` after
  `$disconnect()` in `onModuleDestroy`.
- `main.ts` calls `app.enableShutdownHooks()`.
- Updated the Prisma service spec to assert both shutdown calls.

### BUG-09 — Cloudinary upload URL env name

- `CloudinaryProvider` now reads `CLOUDINARY_UPLOAD_URL`.
- Added it to required environment validation and `.env.example`; removed the
  stale `CLOUDINARY_URL` / `CLOUDINARY_HOST_URL` entries.

### BUG-10 — `Strain.gennetics`

- No application code reads or writes `gennetics`; only the Prisma schema and
  test fixtures reference it.
- **Deferred:** dropping the column is a destructive migration and needs a
  production data audit plus explicit approval.

### BUG-11 — Strain detail counts and dates

- `StrainDetailsDTO.dateAdded` now uses the domain `dateAdded` field instead of
  `createdAt`.
- `findByIdWithPlants` includes each plant's harvest.
- `totalHarvests` now counts distinct harvest IDs across active plants.
- Added a service test with two plants sharing one harvest.

### BUG-12 — Harvest list `endDate`

- `HarvestDTO.fromEntity` now maps `endDate` to an ISO string.
- Added an assertion in `harvests.service.spec.ts`.

### BUG-13 — Seed response shape

- `POST /seeds` and `PATCH /seeds/:id` now return `SeedDetailsDTO`.
- Seed repository create/update include the `strain` relation so the details
  DTO can be built consistently.
- Removed the duplicate `strain` field and the legacy `SeedDTO`; list responses
  use `SeedItemDTO`, detail/create/update responses use `SeedDetailsDTO`.

---

## Files added

- `src/plants/dto/create-plant.dto.spec.ts`
- `src/plants/dto/create-plant-growth.dto.spec.ts`
- `src/strains/dto/create-strain.dto.spec.ts`

## Files removed

- `src/seeds/dto/seed.dto.ts`

## Files with notable behavior changes

- `src/plants/dto/create-plant.dto.ts`
- `src/plants/dto/create-plant-growth.dto.ts`
- `src/plants/dto/plant-growth-log.dto.factory.ts`
- `src/strains/dto/create-strain.dto.ts`
- `src/strains/dto/strain-details.dto.ts`
- `src/strains/repository/strains.repository.ts`
- `src/strains/repository/strains.repository.types.ts`
- `src/seeds/dto/seed-item.dto.ts`
- `src/seeds/dto/seed-details.dto.ts`
- `src/seeds/interface/seeds-repository.interface.ts`
- `src/seeds/repository/seeds.repository.ts`
- `src/seeds/seeds.service.ts`
- `src/seeds/seeds.service.spec.ts`
- `src/harvests/dto/harvest.dto.ts`
- `src/prisma/prisma.service.ts`
- `src/media/provider/cloudinary.provider.ts`
- `src/config/env.validation.ts`
- `src/main.ts`

---

## Not covered

| Item | Reason |
|---|---|
| E2E | Still requires a live PostgreSQL database and Firebase environment. |
| Dropping `Seed.flavorProfile` | Destructive migration; needs a production data audit and explicit approval. |
| Dropping `Strain.gennetics` | Destructive migration; needs a production data audit and explicit approval. |
| Dependency vulnerabilities | The existing audit findings were not addressed in this phase. |

---

## Recommended next step

Review the Phase 2 diff and verification results. If approved, Phase 3
(contracts and consistency, IMP-01 …) can begin.
