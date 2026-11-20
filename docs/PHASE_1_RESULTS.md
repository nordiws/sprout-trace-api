# Phase 1 — Security & Data Integrity Results

**Date:** 2026-11-03
**Scope:** SEC-01 through SEC-08 from `docs/REFACTORING_WORK_PLAN.md`
**Status:** Implemented and verified — Phase 2 followed in `docs/PHASE_2_RESULTS.md`

---

## Verification

| Command | Result |
|---|---|
| `npm run format` | completed; no remaining formatting changes |
| `npm run lint:ci` | **pass** — 0 errors, 2 `sonarjs/no-duplicate-string` warnings in specs |
| `npm run test -- --runInBand` | **pass** — 26/26 suites, 139/139 tests |
| `npm run build` | **pass** |

The two lint warnings are non-blocking duplicate-string notices in test fixtures
(`firebase-auth.guard.spec.ts`, `seeds.service.spec.ts`). They can be cleaned up
during a later tooling/contracts pass.

---

## Implemented items

### SEC-01 — Cross-tenant relation injection

- Added `OwnershipService` (`src/common/services/ownership.service.ts`) with
  `assertStrainOwned`, `assertSeedOwned`, `assertHarvestOwned`, and
  `assertPlantRelationsOwned`.
- Every check queries `{ id, userId, active: true }` and throws
  `NotFoundException` so UUIDs cannot be enumerated across tenants.
- Added global `OwnershipModule` (`src/common/ownership.module.ts`).
- `PlantsService.create/update` now verifies `strainId`, `seedId`, and
  `harvestId` before writing.
- `SeedsService.create/update` now verifies `strainId` before writing.
- Added regression tests in `ownership.service.spec.ts`,
  `plants.service.spec.ts`, and `seeds.service.spec.ts`.

### SEC-02 — Harvest update scoping

- `IHarvestsRepository.update` and `HarvestsRepository.update` now require
  `userId` and use `where: { id, userId, active: true }`.
- `HarvestsService.update` passes the current user ID.
- Repository and service specs updated.

### SEC-03 — Soft-delete unique-name collision

- Implemented **restore-on-create** instead of a partial unique index, avoiding
  an untested migration in this phase.
- Added `findByName(userId, name)` and `restore(userId, id, data)` to the strain
  repository contract and implementation.
- `StrainsService.create` now:
  - returns `409 Conflict` when an active strain already uses the name;
  - restores a matching soft-deleted strain and sets `active = true`.
- Added active-conflict and restore-path tests.

### SEC-04 — Prisma error mapping

- Added `PrismaExceptionFilter`
  (`src/common/filters/prisma-exception.filter.ts`), registered globally through
  `APP_FILTER`.
- Mappings:
  - `P2002` → `409`
  - `P2025` → `404`
  - `P2003` / `P2014` / `P2011` / `P2023` → `400`
  - unknown known-request errors → `500` with a generic message
- Unexpected errors are logged; response bodies are consistent
  (`statusCode`, `error`, `message`, `path`, `timestamp`).
- Added `prisma-exception.filter.spec.ts`.

### SEC-05 — Auth error separation

- `FirebaseAuthGuard` now converts only Firebase token-verification failures to
  `401`.
- User-resolution/database failures propagate instead of being mislabeled as
  invalid credentials.
- `UserService` throws `ForbiddenException('User disabled')` for inactive users.
- Added guard tests for database failures and disabled users; updated the user
  service spec.

### SEC-06 — CORS, security headers, rate limiting

- Added `helmet` (`contentSecurityPolicy` disabled so Swagger UI still works).
- CORS now reads `CORS_ORIGINS` (comma-separated allowlist). When unset, all
  origins are allowed only outside production.
- Added global `ThrottlerModule` + `ThrottlerGuard`:
  - 100 requests per 60 seconds per client.
- Dependency additions: `helmet`, `@nestjs/throttler`.

### SEC-07 — Environment validation

- Added `src/config/env.validation.ts`.
- Required at boot: `DATABASE_URL`, `FIREBASE_PROJECT_ID`,
  `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `CLOUDINARY_CLOUD_NAME`,
  `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`.
- `PORT` must be an integer from 1–65535.
- `CORS_ORIGINS`, when present, must contain at least one non-empty origin.
- `main.ts` calls `validateEnv()` before creating the Nest application and
  listens on the numeric port.
- Documented `PORT` and `CORS_ORIGINS` in `.env.example`.
- Added `env.validation.spec.ts`.

### SEC-08 — UUID and input-bound validation

- Added `ParseUUIDPipe` to every resource ID route parameter in the plants,
  seeds, strains, and harvests controllers.
- Added `@IsUUID()` to `strainId`, `seedId`, and `harvestId` DTO fields.
- Added `@MaxLength(100)` to all list `search` filters.

---

## Additional fix

- `SeedsService.update` now maps `strainId` to
  `strain: { connect: { id: strainId } }` instead of passing an invalid raw
  Prisma field. This also removes the previous `500` path for seed updates and
  is covered by a new test.

---

## Files added

- `src/common/services/ownership.service.ts`
- `src/common/services/ownership.service.spec.ts`
- `src/common/ownership.module.ts`
- `src/common/filters/prisma-exception.filter.ts`
- `src/common/filters/prisma-exception.filter.spec.ts`
- `src/config/env.validation.ts`
- `src/config/env.validation.spec.ts`

## Files with notable behavior changes

- `src/main.ts`
- `src/app.module.ts`
- `src/auth/guards/firebase-auth.guard.ts`
- `src/users/user.service.ts`
- `src/plants/plants.service.ts`
- `src/seeds/seeds.service.ts`
- `src/strains/strains.service.ts`
- `src/strains/repository/strains.repository.ts`
- `src/strains/interface/strains-repository.interface.ts`
- `src/harvests/harvests.service.ts`
- `src/harvests/repository/harvests.repository.ts`
- `src/harvests/interface/harvests-repository.interface.ts`
- Resource controllers and filter/create DTOs for UUID/length validation

---

## Not covered

| Item | Reason |
|---|---|
| E2E | Still requires a live PostgreSQL database and Firebase environment. |
| Partial unique index for `Strain` | Deferred; restore-on-create solves the immediate `P2002` path without an untested migration. |
| Stricter per-route auth throttling | Only the global 100/60s limit was added; there are no dedicated auth routes to scope yet. |
| Dependency vulnerabilities | The existing 76 audit findings were not addressed in this phase. |

---

## Recommended next step

Review the Phase 1 diff and verification results. If approved, Phase 2
(correctness hotfixes BUG-01 … BUG-13) can begin.
