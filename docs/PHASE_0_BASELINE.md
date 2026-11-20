# Phase 0 — Baseline Report

**Date:** 2026-11-02
**Commit:** `e87964c`
**Scope:** Install, format, lint, unit tests, build, CI skeleton. No behavior changes.

---

## Environment

| Item | Value |
|---|---|
| OS | Windows (bash shell) |
| Node.js | v26.8.1 |
| npm | 12.2.0 |
| Prisma | 7.4.1 (generated client) |
| Package install | `npm ci` — 956 packages |

> **Local npm note:** npm 12 on this machine tried to spawn `/bin/bash` for scripts and failed. Commands were run with `npm_config_script_shell=/usr/bin/bash`. This is a local environment quirk, not a repository issue. CI uses Ubuntu and is unaffected.

---

## Initial baseline (before fixes)

### Unit tests

```text
Test Suites: 3 failed, 20 passed, 23 total
Tests:       9 failed, 110 passed, 119 total
```

Failing suites:

| Suite | Cause |
|---|---|
| `src/plants/plants.service.spec.ts` | Expected `toPrismaCreateInput(plantId)`; the service now passes `{ plantId, harvestId }`. |
| `src/plants/repository/plants.repository.spec.ts` | Stale `growthLogs: true` includes; calls removed `findByIdWithLastLog`. |
| `src/plants/dto/plant-growth-log.dto.factory.spec.ts` | Expected old properties `measurement`/`nutrient`/`pest`/`training`/`treatment`; factory uses `*Log`. |

### Lint

```text
5 errors, 3 warnings
```

| File | Issue |
|---|---|
| `src/auth/guards/firebase-auth.guard.spec.ts` | Unused `userService`; duplicate string literal. |
| `src/auth/guards/firebase-auth.guard.ts` | Unused `error` binding; unsafe `any` assignment. |
| `src/media/provider/cloudinary.provider.ts` | `async` method without `await`. |
| `src/plants/plants.service.ts` | Unbound static method passed to `Array.map`. |

### Build

Not reached until lint/tests were fixed.

### Dependency audit

`npm ci` reported **76 vulnerabilities** (4 low, 37 moderate, 31 high, 4 critical). No dependency upgrades were applied in Phase 0. This is recorded for a future tooling/dependency phase.

---

## Changes applied

### 1. Formatting

Ran `npm run format` (Prettier with `semi: false`, `singleQuote: true`, `trailingComma: all`). 44 source/test files were reformatted. No logic changes.

### 2. Stale test fixtures

- `src/plants/plants.service.spec.ts` — added `harvestId` to the plant fixture; updated the expected `toPrismaCreateInput` argument.
- `src/plants/repository/plants.repository.spec.ts` — extracted `growthLogInclude`, updated create/update expectations, and replaced the removed `findByIdWithLastLog` test with `findByIdWithAllLogs`.
- `src/plants/dto/plant-growth-log.dto.factory.spec.ts` — updated assertions to `measurementLog`, `nutrientLog`, `pestLog`, `trainingLog`, `treatmentLog`.

### 3. Lint fixes

- `src/auth/guards/firebase-auth.guard.ts`
  - `catch (error)` → `catch` (binding was unused).
  - Replaced the unsafe `payload.roles as string[]` assignment with an `Array.isArray` + type-guard filter.
  - Replaced `payload.name || ...` with a type-safe fallback.
- `src/auth/guards/firebase-auth.guard.spec.ts`
  - Removed the unused `userService` variable.
  - Extracted the repeated email literal into `testEmail`.
- `src/media/provider/cloudinary.provider.ts`
  - Removed `async` and returned `Promise.resolve(...)` to satisfy the `IMediaProvider` contract without a no-op `await`.
- `src/plants/plants.service.ts`
  - `data.map(PlantDTO.from...)` → `data.map((plant) => PlantDTO.from...(plant))` to avoid unbound-method scoping.

### 4. CI skeleton

- Added `.github/workflows/ci.yml` (Node 22, `npm ci`, `prisma generate`, lint, unit tests, build).
- Added `lint:ci` to `package.json` so CI checks lint without `--fix`.

---

## Final baseline (after fixes)

```text
Lint:  npm run lint:ci  → clean (0 errors, 0 warnings)
Tests: npm run test    → 23 suites passed, 119 tests passed
Build: npm run build   → success
```

| Command | Result |
|---|---|
| `npm ci` | 956 packages installed |
| `npx prisma generate` | Prisma Client 7.4.1 generated |
| `npm run format` | 44 files reformatted |
| `npm run lint:ci` | **pass** |
| `npm run test -- --runInBand` | **23/23 suites, 119/119 tests** |
| `npm run build` | **pass** |

---

## Not covered in Phase 0

| Item | Reason |
|---|---|
| E2E tests | `test/app.e2e-spec.ts` boots `AppModule`, which connects to PostgreSQL and requires Firebase env. No test database is configured yet (TOOL-05). |
| Dependency vulnerabilities | 76 audit findings remain; no upgrades applied (deferred to tooling phase). |
| Behavior fixes | All BUG/SEC/IMP items remain untouched; Phase 1 is not approved yet. |

---

## Recommended next step

Review this baseline and the diff, then approve **Phase 1 — Security & data integrity** from `docs/REFACTORING_WORK_PLAN.md` (starting with SEC-01, cross-tenant relation injection).
