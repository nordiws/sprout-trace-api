# Phase 8 Results - Operational truth and contract polish

**Status:** Completed and verified
**Date:** 2026-11-23
**Scope:** documentation accuracy, migration/constraint operations, IMP-04
pagination metadata, and small operational corrections. No schema changes, no new
product features, and no provider changes.

---

## 1. What changed

### Documentation truth

Updated the documents that still described the pre-migration state:

- `README.md` - migration status, generic `.env.example` note, Compose
  `DATABASE_URL` example, constraint-validation step, seed warning, and
  pagination contract.
- `docs/PHASE_2_RESULTS.md`, `docs/PHASE_3_RESULTS.md`, and
  `docs/PHASE_4_RESULTS.md` - completion status and deferred items now point to
  the later phases that completed them.
- `docs/PHASE_5_RESULTS.md` - Phase 4 migration applied; Phase 6 seed fixtures
  completed; dependency audit count refreshed.
- `docs/PHASE_6_RESULTS.md` - committed/applied status, verification table,
  deferred-work list, and live-database rollback notes.
- `docs/PHASE_7_RESULTS.md` - committed/applied status, 26/26 constraint
  validation, rollback notes, and remaining deferred work.
- `docs/PROJECT_MAP.md` - applied migration history, validated constraints, and
  pagination fields.
- `docs/REFACTORING_WORK_PLAN.md` - Phases 0-8 status, Phase 7/8 sections,
  decision-table cleanup, and approval/commit-sequence notes.
- `.opencode/skills/sprout-trace-api/SKILL.md` - applied migration guidance,
  constraint-validation command, and pagination fields.

### IMP-04 pagination metadata

`PaginationDTO` now returns:

```ts
{
  page: number
  limit: number
  total: number
  totalPages: number
  hasNext: boolean
  hasPrevious: boolean
}
```

The existing fields are unchanged. `totalPages` is `0` for an empty result set.
Invalid `page`, `limit`, and `total` inputs are normalized safely. Swagger
examples were added to the DTO fields.

Tests cover first, middle, last, exact-boundary, empty, and invalid-input cases
in `src/common/dto/pagination.dto.spec.ts`. The E2E pagination assertion was
updated in `test/app.e2e-spec.ts`.

### Operations

- Added `docs/OPERATIONS.md` with pre-migration checks, `migrate status`,
  `migrate deploy`, constraint validation, seed guard, rollback expectations,
  Neon/SSL notes, and Windows-safe commands.
- Added `scripts/validate-constraints.ts`. It finds unvalidated public check
  constraints, runs `ALTER TABLE ... VALIDATE CONSTRAINT`, prints a summary, and
  exits non-zero on failure. It never prints the connection string.
- Added `npm run prisma:validate-constraints`.
- Extended lint/format coverage to `scripts/`.

### Configuration

- `tsconfig.json` now uses an explicit `paths` mapping for `src/*` instead of
  `baseUrl`. This was an existing working-tree cleanup; build and tests pass with
  it.

---

## 2. Verification

Commands were run from the repository root on 2026-11-23.

| Check | Result |
|---|---|
| `git status --short --branch` | branch `feature/open-code-refactors` |
| `prisma migrate status` | 12 migrations found; `Database schema is up to date!` |
| `prisma validate` | schema valid |
| `eslint "{src,apps,libs,test,scripts}/**/*.ts"` | 0 errors, 1 pre-existing `sonarjs/no-duplicate-string` warning |
| `jest --runInBand` | 34/34 suites, 210/210 tests passed |
| `jest --config ./test/jest-e2e.json --runInBand` | 1/1 suite, 5/5 tests passed |
| `nest build` | passed |
| `scripts/validate-constraints.ts` | found 0 unvalidated public check constraints; validated 0; failed 0; remaining 0 |
| Production seed guard | refused production seed as expected; no database writes |
| Local Markdown links | 15 files checked; all local links resolve |
| Stale-state search | no stale pre-migration state statements outside the historical rationale in `docs/PHASE_8_PLAN.md` |
| `npm audit` | 74 total: 2 low, 33 moderate, 35 high, 4 critical |

The E2E health failure log is expected: the suite deliberately exercises the
`503` readiness path.

On this Windows environment, npm scripts could not spawn `/bin/bash`, so the
constraint script was run directly with
`node ./node_modules/ts-node/dist/bin.js scripts/validate-constraints.ts`. The
`npm run prisma:validate-constraints` alias remains available for normal
environments.

---

## 3. Seed decision

The demo seed was **not run** against Neon `sprout-trace-prd`. Phase 8 was
approved as scoped, but no explicit seed approval was given. The seed remains
optional and must be run only with explicit approval because it creates demo
data in a shared database.

The production guard was re-exercised without touching the database:
`NODE_ENV=production node ./node_modules/ts-node/dist/bin.js prisma/seed.ts`
exited with `Refusing to seed demo data in production. Set SEED_DEMO_DATA=true to
override.`

---

## 4. Remaining deferred items

- Live Firebase/PostgreSQL integration E2E. The current E2E suite is a mocked
  smoke suite.
- Dependency upgrades. The audit was recorded but no packages were changed.
- Demo seed against the shared database.
- Production data backfill; the current Neon database contains disposable test
  data.

---

## 5. Changed files

- `.opencode/skills/sprout-trace-api/SKILL.md`
- `README.md`
- `docs/OPERATIONS.md` (new)
- `docs/PHASE_2_RESULTS.md`
- `docs/PHASE_3_RESULTS.md`
- `docs/PHASE_4_RESULTS.md`
- `docs/PHASE_5_RESULTS.md`
- `docs/PHASE_6_RESULTS.md`
- `docs/PHASE_7_RESULTS.md`
- `docs/PHASE_8_PLAN.md` (new)
- `docs/PHASE_8_RESULTS.md` (new)
- `docs/PROJECT_MAP.md`
- `docs/REFACTORING_WORK_PLAN.md`
- `package.json`
- `scripts/validate-constraints.ts` (new)
- `src/common/dto/pagination.dto.ts`
- `src/common/dto/pagination.dto.spec.ts` (new)
- `test/app.e2e-spec.ts`
- `tsconfig.json`
