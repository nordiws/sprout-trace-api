# Phase 13 Results — API follow-ups and contract gaps

**Status:** Completed and verified
**Date:** 2026-12-02
**Scope:** additive API follow-ups for the frontend contract. No `/api/v2`, no
destructive migration, no production backfill, and no seeding.

---

## 1. Delivered by stage

### 13A — contract completeness

- `PlantDTO` and plant details include `motherPlantId` and `motherPlantCode`;
  list/detail responses also expose the `motherPlant` summary.
- Seed responses include `dateAdded`.
- `GET /harvests` includes `plantCount` and `plantsPreview` while keeping the
  existing full `plants` array for one release. The repository loads the relation
  count instead of a second query.

### 13B — read and batch endpoints

- `GET /plants/:id/growth-logs` with `type`, `from`, `to`, `page`, and `limit`.
  Results keep the existing timeline semantics: plant logs plus harvest-wide
  logs.
- `GET /harvests/:id/plants` with `page` and `limit`.
- `GET /harvests/:id/timeline` with `from`, `to`, `page`, and `limit`.
- `GET /dashboard/summary` with `months` (1–24) and `upcomingLimit` (1–20).
  Returns `counts`, `plantStatusCounts`, `monthlyHarvests` (including
  `yieldTotal`), and `upcomingPlants` (including `strainName`, excluding
  `HARVESTED`, with UTC day boundaries). Monthly bucketing selects only
  date/yield columns.
- `POST /{plants,seeds,strains,harvests}/batch-delete` returns
  `{ deleted, failed }`. Per-item failure codes are `NOT_FOUND`,
  `HAS_ACTIVE_PLANTS`, `HAS_ACTIVE_DEPENDENTS`, and `DELETE_FAILED`. Duplicate
  ids are deduplicated and an all-failed batch still returns `200`.

### 13C — dependencies and CI

- Dependency refresh with `npm update`, plus an `effect` override that removes
  the remaining high-severity advisory in the Prisma toolchain.
- Jest pinned to `~30.4.2`; this is the lowest-advisory release line available
  today.
- CI push trigger changed from `branches: [main]` to `branches: [master]`.

---

## 2. Deferred

- **BE-13.7 (opt-in live integration suite) is deferred by decision.** No
  Firebase Auth emulator, disposable-database guard, `test:integration` script,
  Docker service, or CI integration job is added. Verification stays on unit
  tests plus the mocked local E2E suite. Revisit only with explicit approval for
  Docker/emulator infrastructure.
- Major upgrades remain deferred: `firebase-admin` 14.x (requires the whole
  Google Cloud chain to move), `@nestjs/cli` 12.x (peer-requires TypeScript 6),
  and the `@nestjs/*` 12.x runtime line. They are tracked as moderate advisories
  below.

---

## 3. Verification

| Check | Result |
| --- | --- |
| `tsc --noEmit` | pass |
| `jest --runInBand` | 43 suites / 316 tests pass |
| `jest --config ./test/jest-e2e.json --runInBand` | 1 suite / 31 tests pass |
| `eslint` | 0 errors, 7 pre-existing warnings |
| `nest build` | pass |
| `prisma validate` | pass |
| `npm audit` | 0 high, 0 critical, 19 moderate |

The remaining moderate advisories are dev-toolchain or deferred-major
dependencies: `@nestjs/cli` 11's `glob`/`minimatch` chain, `firebase-admin` 13's
Google Cloud chain (`firebase-admin` 14 is the fix), and the current Jest line,
which has no fixed release yet. No application runtime advisory remains without
a documented path.

---

## 4. Changed files

Key additions and changes:

- `src/dashboard/` — module, controller, service, repository, DTOs, specs.
- `src/common/dto/batch-delete.dto.ts` — request/response DTOs.
- `src/common/utils/batch-delete.util.ts` — shared per-item delete logic.
- `src/plants/`, `src/seeds/`, `src/strains/`, `src/harvests/` — new routes,
  DTO fields, repository methods, service/controller wiring, and specs.
- `test/app.e2e-spec.ts` — 13A/13B route coverage and Prisma mocks.
- `.github/workflows/ci.yml` — `master` push trigger.
- `package.json`, `package-lock.json` — dependency refresh and overrides.
- `docs/PHASE_13_PLAN.md`, `docs/REFACTORING_WORK_PLAN.md` — amended scope and
  staging.
