# Phase 8 Plan - Operational truth and contract polish

**Status:** Approved and implemented - see `docs/PHASE_8_RESULTS.md`
**Date:** 2026-11-20
**Approved:** 2026-11-23
**Scope:** documentation accuracy, migration/constraint operations, IMP-04
pagination metadata, and small correctness fixes. No schema changes, no new
product features, and no provider changes.

---

## Why Phase 8

Phase 7 is now committed and applied, but several documents still describe the
pre-migration state. The gap is operational rather than architectural:

- `docs/PHASE_5_RESULTS.md`, `docs/PHASE_6_RESULTS.md`, and
  `docs/PHASE_7_RESULTS.md` still say migrations were uncommitted or not
  executed.
- `docs/PROJECT_MAP.md` still says the Phase 4, Phase 6, and Phase 7 migrations
  were never applied.
- `README.md` still says `.env.example` matches the Docker Compose database
  default, but `.env.example` now intentionally uses the generic
  `DATABASE_URL="database_url_here"`.
- `.opencode/skills/sprout-trace-api/SKILL.md` still says the Phase 6 and Phase 7
  migrations were not applied.
- `IMP-04` pagination metadata remains deferred.
- There is no repeatable command for validating `NOT VALID` constraints after a
  migration.

Phase 8 closes those gaps without changing the domain model.

---

## Pre-work already completed

These items are already done and are recorded here so the Phase 8 results can
reference them:

| Check | Result |
|---|---|
| Phase 4, Phase 6, Phase 7 migrations | applied to Neon `sprout-trace-prd` |
| `prisma migrate status` | `Database schema is up to date!` |
| Phase 7 `NOT VALID` constraints | 26/26 validated, 0 failed, 0 remaining |
| Unit tests | 33/33 suites, 203/203 tests |
| E2E tests | 1/1 suite, 5/5 tests |
| Build | passed |
| Lint | 0 errors, 1 pre-existing warning |
| Git branch | `feature/open-code-refactors` |
| Demo seed | not run |

---

## Workstream A - Documentation truth

### A1. Update `README.md`

- State that Phase 4, Phase 6, and Phase 7 migrations are applied.
- Replace the claim that `.env.example` matches the Docker Compose default.
  Explain that `DATABASE_URL` is generic and show the Compose URL as an
  example only.
- Add the constraint-validation step after `migrate deploy`.
- Clarify that the seed is optional and requires explicit approval against a
  shared database.
- Keep the Windows-safe direct Node commands where `npm` scripts may not work.

### A2. Update `docs/PHASE_5_RESULTS.md`

- Remove the stale statement that the Phase 4 index migration is not applied.
- Move realistic seed fixtures from "remaining Phase 6 work" to "completed in
  Phase 6".
- Keep the live PostgreSQL/Firebase E2E gap, but label it as a testing gap
  rather than a phase blocker.

### A3. Update `docs/PHASE_6_RESULTS.md`

- Change the status to committed and applied.
- Update the verification table to show the migration was executed.
- Remove the "migration not executed" warning.
- Update deferred work: `Seed.flavorProfile` and `Strain.gennetics` were dropped
  in Phase 7; growth-log and harvest numeric normalization was completed in
  Phase 7.
- Update rollback notes to reflect that the migration is live.

### A4. Update `docs/PHASE_7_RESULTS.md`

- Change the status to committed and applied.
- Record the applied migration date and the 26/26 constraint validation.
- Remove the "no commit, branch, or pull request" statement.
- Replace "not applied anywhere" rollback language with live-database rollback
  guidance.
- Keep the strict-data-audit notes as historical migration guidance.

### A5. Update `docs/PROJECT_MAP.md`

- Correct the migration history: Phase 4, Phase 6, and Phase 7 are applied.
- Correct the Phase 7 traceability note.
- Record that all 26 Phase 7 check constraints are validated.
- Update the generated-from-working-tree note.
- Keep the environment and API contract sections aligned with `.env.example`.

### A6. Update `docs/REFACTORING_WORK_PLAN.md`

- Change the top-level status to Phases 0-7 completed and verified.
- Add a Phase 7 section linking to `docs/PHASE_7_RESULTS.md`.
- Add a Phase 8 proposed section linking to this document.
- Update the Phase 2 status rows for `flavorProfile` and `gennetics`: both were
  dropped in Phase 7.
- Update the decision table rows that still say the columns are deferred.
- Update the approval section to show Phase 7 completed and Phase 8 awaiting
  approval.
- Keep `IMP-04` listed as deferred until Workstream B completes it.

### A7. Update `.opencode/skills/sprout-trace-api/SKILL.md`

- Remove the "Phase 6 and Phase 7 migrations are not applied" statements.
- Record that the migrations are applied and the constraints are validated.
- Update the migration pitfalls to describe rollback and validation rather than
  first-time application.
- Keep the Phase 7 invariants and DTO rules unchanged.

### A8. Add `docs/PHASE_8_RESULTS.md`

After implementation, add a results document with:

- changed files;
- exact verification commands and counts;
- constraint validation result;
- seed decision;
- any remaining deferred items.

---

## Workstream B - Contract and operations improvements

### B1. Implement IMP-04 pagination metadata

Add derived fields to `PaginationDTO`:

```ts
export class PaginationDTO {
  page: number
  limit: number
  total: number
  totalPages: number
  hasNext: boolean
  hasPrevious: boolean
}
```

Requirements:

- Keep the existing `page`, `limit`, and `total` fields.
- Derive the new fields in `PaginationDTO.mapper`.
- Handle `limit <= 0` safely.
- Add unit tests for first, middle, last, and empty pages.
- Update Swagger examples and any README/API-contract notes that list pagination
  fields.
- Treat this as additive; do not rename or remove existing fields.

### B2. Add a migration and constraint runbook

Create `docs/OPERATIONS.md` with:

- pre-migration backup checklist;
- `migrate status`;
- `migrate deploy`;
- constraint validation;
- seed guard and `SEED_DEMO_DATA`;
- rollback expectations;
- Neon/SSL connection notes;
- Windows-safe command examples.

### B3. Add a repeatable constraint-validation script

Add `scripts/validate-constraints.ts` and an npm script:

```json
"prisma:validate-constraints": "ts-node scripts/validate-constraints.ts"
```

The script should:

- connect using `DATABASE_URL`;
- find all `pg_constraint` check constraints with `convalidated = false` in the
  `public` schema;
- run `ALTER TABLE ... VALIDATE CONSTRAINT ...` for each;
- print a summary and exit non-zero on failure;
- never print the connection string or credentials.

If adding a script is considered too much for this phase, document the SQL
equivalent in `docs/OPERATIONS.md` instead.

### B4. Re-run the dependency audit

- Run `npm audit` and record the current count.
- Do not apply major upgrades without separate approval.
- Document whether the old "76 vulnerabilities" note is still accurate.

### B5. Optional seed verification

- Run `db:seed` against Neon only with explicit approval.
- Verify the production guard still refuses to seed without
  `SEED_DEMO_DATA=true`.
- Record whether demo data was created.

---

## Workstream C - Verification

Run and record:

```powershell
git status --short --branch
node ./node_modules/prisma/build/index.js migrate status
node ./node_modules/prisma/build/index.js validate
node ./node_modules/eslint/bin/eslint.js "{src,apps,libs,test}/**/*.ts"
node ./node_modules/jest/bin/jest.js --runInBand
node ./node_modules/jest/bin/jest.js --config ./test/jest-e2e.json --runInBand
node ./node_modules/@nestjs/cli/bin/nest.js build
```

Also verify:

- the constraint query returns zero unvalidated public check constraints;
- a repository-wide search for `not applied`, `uncommitted`, and
  `not executed` only returns historical text that is explicitly marked as such;
- all Markdown links resolve;
- `README.md`, `docs/`, and the project skill agree on migration state.

---

## Out of scope

- Prisma schema changes or new migrations.
- Product behavior or new endpoints.
- Auth or database provider changes.
- RBAC/roles.
- Live Firebase/PostgreSQL integration E2E. That should be a separate phase.
- Forced dependency upgrades.

---

## Risks and mitigations

| Risk | Mitigation |
|---|---|
| Documentation edits drift again | Add a status table and a final grep check |
| Pagination fields change response shape | Additive fields only; update tests and Swagger |
| Constraint script needs a live database | Skip it in CI unless `DATABASE_URL` is present |
| Seeding a shared database adds demo data | Require explicit approval and record the decision |
| Large docs diff is hard to review | Commit docs separately from code changes |

---

## Acceptance criteria

- [x] `README.md`, all phase result docs, `PROJECT_MAP.md`,
      `REFACTORING_WORK_PLAN.md`, and the project skill match the actual
      migration and constraint state.
- [x] No stale "not applied" or "uncommitted" statements remain outside
      explicitly historical notes.
- [x] `IMP-04` pagination metadata is implemented and tested.
- [x] A migration/constraint runbook exists.
- [x] Constraint validation is repeatable or documented with exact SQL.
- [x] Unit tests, E2E tests, lint, build, and `migrate status` pass.
- [x] `docs/PHASE_8_RESULTS.md` records the final state.
- [x] The seed decision is recorded.

---

## Approval

- [x] Approve Phase 8 as scoped.
- [ ] Approve documentation cleanup only.
- [ ] Approve documentation plus `IMP-04`; defer the operations script.
- [ ] Request changes.
