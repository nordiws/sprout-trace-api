# Phase 7 Results — Traceability model

**Status:** Completed, committed, and applied to the current Neon database on
2026-11-20. All 26 Phase 7 check constraints were validated after deployment.
Phase 8 followed in `docs/PHASE_8_RESULTS.md`.

**Scope:** seed provenance for plants, harvest as a collection of plants,
plant propagation type and clone lineage, derived germination, harvest-scoped
growth logs, computed harvest yield, remaining numeric normalization, and
removal of legacy columns.

---

## 1. Breaking changes under `/api/v1`

Phase 7 intentionally changes request/response types without adding `/api/v2`.

| Area | Before | After |
|---|---|---|
| Plant provenance | `Plant.strainId` was required | `Plant.strainId` is removed; the strain is derived through `Plant.seed` |
| Plant seed | `Plant.seedId` existed but plants could be treated independently | `Plant.seedId` is required; a plant cannot exist without a seed |
| Plant harvest | `Plant.harvestId` was required | still required, but **immutable** after creation |
| Plant propagation | not modeled | `PlantPropagationType` (`SEED` / `CLONE`) and optional `Plant.motherPlantId` |
| Plant date fields | `expectedHarvest`, `expectedFlowering` | `expectedHarvestDate`, `expectedFloweringDate` |
| Plant measurements | `height` | `heightCm` |
| Plant watering fields | `lastWatered`, `nextWatering` (text) | `lastWateredAt`, `nextWateringAt` (`DateTime?`) |
| Seed germination | stored `germinated` / `germinationRate` columns | derived `germinatedCount` and `germinationRate` in responses |
| Seed days to harvest | text | nullable integer |
| Seed identifiers | no uniqueness beyond `code` | unique `[userId, inscriptionCode]` and `[userId, strainId, batchNumber]` |
| Seed strain | freely changeable | immutable while active plants reference the seed |
| Harvest yield | manual `totalYield` only | manual `totalYield` plus computed `plantYieldTotal` and `yieldDifference` |
| Harvest completion | no yield requirement | `totalYield` is required when `status = COMPLETED` |
| Growth logs | plant logs with a required harvest | harvest-scoped logs; `plantId` is optional plant attribution |
| Growth-log response | no scope | `scope: 'PLANT' | 'HARVEST'` |
| Harvest growth logs | no endpoint | `POST` / `GET /harvests/:id/growth-logs` |
| Legacy columns | `Strain.gennetics`, `Seed.flavorProfile` | dropped |
| Numeric strings | some detail and harvest fields were text | numeric `Decimal` / integer fields |

### Plant field renames

| Old | New |
|---|---|
| `expectedHarvest` | `expectedHarvestDate` |
| `expectedFlowering` | `expectedFloweringDate` |
| `height` | `heightCm` |
| `lastWatered` | `lastWateredAt` |
| `nextWatering` | `nextWateringAt` |

`lastWateredAt` and `nextWateringAt` are now `DateTime?`. The migration keeps
legacy values that look like ISO dates and stores everything else as `NULL`.

### Germination semantics

`Seed.germinatedCount` counts **active plants propagated from seed** that belong
to the seed. Clones are excluded because they did not germinate from that seed.
`germinationRate` is `(germinatedCount / totalSeeds) * 100`, rounded to two
decimals, or `null` when `totalSeeds` is zero.

### Harvest yield semantics

- `Harvest.totalYield` remains a manually entered value in grams.
- `plantYieldTotal` is the sum of `dryWeight` over active plants in the harvest.
- `yieldDifference` is `totalYield - plantYieldTotal` when both values exist.
- A completed harvest must have a `totalYield`.

---

## 2. Prisma schema and migration

Schema changes in `prisma/schema.prisma`:

- `Plant.seedId` is required; `Plant.strainId` and the `Strain.plants` relation
  are removed.
- `Plant.propagationType` defaults to `SEED`; `Plant.motherPlantId` is a
  self-relation (`PlantClones`) with `ON DELETE SET NULL`.
- Plant fields renamed as listed above.
- `Seed.daysTillHarvest` is `Int?`; `Seed.germinated`, `Seed.germinationRate`,
  `Seed.flavorProfile`, and `Strain.gennetics` are removed.
- Seed gains unique constraints on `[userId, inscriptionCode]` and
  `[userId, strainId, batchNumber]`.
- `HarvestTimeline.createdAt` and the five growth-log detail models gain
  `createdAt`.
- Growth detail numeric fields and harvest drying/curing fields are numeric.
- `PlantGrowthLog.plantId` is optional; `harvestId` is required.

Migration:
`prisma/migrations/20261107120000_phase7_traceability_model/migration.sql`.

The migration:

1. Adds `PlantPropagationType` and the clone columns.
2. Aborts if any `Plant.strainId` differs from its seed's `strainId`, then drops
   the denormalized plant strain column and its foreign key/index.
3. Renames the plant fields and converts legacy watering text to timestamps.
4. Normalizes remaining numeric strings in growth-log details, harvest
   drying/curing fields, and `Seed.daysTillHarvest`.
5. Drops the stored germination columns and the legacy
   `Seed.flavorProfile` / `Strain.gennetics` columns.
6. Adds `createdAt` to append-only detail and timeline rows.
7. Aborts on duplicate seed identifiers, then creates the unique indexes.
8. Adds the clone self-relation and index.
9. Aborts if any plant-attributed growth log points at a plant from a different
   harvest. It then installs a trigger that enforces the same rule for new
   writes.
10. Replaces the harvest growth-log index with `[harvestId, date]`.
11. Adds range and ordering check constraints as `NOT VALID`, so legacy rows do
    not block the migration while new writes are enforced.

The migration is intentionally strict: resolve plant/seed strain mismatches,
growth-log/harvest mismatches, and duplicate seed identifiers **before**
applying it.

> **Applied:** the migration was executed against the Neon database
> `sprout-trace-prd` on 2026-11-20, followed by validation of all 26 check
> constraints. For a new environment, validate it against a disposable
> PostgreSQL 16 database, audit existing data, and take a backup before applying
> it. Do not run it against production without explicit approval.

---

## 3. Model decisions

### A plant's provenance is its seed

`Plant.seedId` is required and the strain is read through `Seed.strain`. This
removes the possibility of a plant pointing at a strain that differs from its
seed. The migration aborts on existing mismatches instead of guessing which
value is correct.

`Plant.seedId`, `Plant.harvestId`, `Plant.propagationType`, and
`Plant.motherPlantId` are immutable after creation. A plant cannot be moved to a
different harvest, re-parented, or converted between seed-grown and clone.

### Harvest-level growth logs are primary

Growth logs belong to a harvest and may optionally be attributed to one of its
plants. This allows harvest-wide observations (for example, a room measurement)
without inventing a plant. A plant timeline returns both its own logs and the
harvest-wide logs for the same harvest. The API exposes `scope` so clients can
distinguish them.

### Clones and mothers

`PlantPropagationType.CLONE` requires `motherPlantId`; `SEED` plants cannot
reference a mother. The mother plant is ownership-checked on create.

### Seed strain immutability

A seed's strain cannot change while active plants reference the seed, because
those plants derive their strain through the seed. The service returns
`409 Conflict`; reassign or archive the dependent plants first.

### Legacy drops

`Strain.gennetics` was a misspelled duplicate of `genetics`, and
`Seed.flavorProfile` was superseded by `Seed.flavor`. Both are dropped in this
phase after the earlier compatibility period.

---

## 4. API changes

### New harvest growth-log endpoints

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/harvests/:id/growth-logs` | Add a harvest-level log, optionally with `plantId` |
| `GET` | `/harvests/:id/growth-logs` | List growth logs for a harvest (optional `plantId` filter) |

`GET /harvests/:id/growth-logs` accepts `page`, `limit`, `type`, `plantId`,
`from`, and `to`. Responses use the standard `{ pagination, data }` wrapper and
the `PlantGrowthLogDTO` shape.

### Plant growth logs

- `POST /plants/:id/growth-logs` continues to create a plant-attributed log.
- `GET /plants/:id` returns the plant's own logs plus harvest-wide logs for the
  same harvest.
- `PlantGrowthLogDTO` adds `scope: 'PLANT' | 'HARVEST'` and `createdAt`.

### Plant and harvest responses

- Plant responses expose `seedId` / `seedName`, `strainId` / `strainName`
  derived from the seed, `propagationType`, and details include
  `motherPlantId` / `motherPlantCode`.
- Harvest details expose `plantYieldTotal` and `yieldDifference`.
- Seed responses expose `germinatedCount` and computed `germinationRate`.

---

## 5. Seed fixtures

`prisma/seed.ts` now matches the Phase 7 model:

- Plants reference their seed and harvest; there is no direct plant strain.
- Plants use `expectedHarvestDate`, `expectedFloweringDate`, `heightCm`,
  `lastWateredAt`, and `nextWateringAt`.
- Plants set `propagationType` and `motherPlantId`.
- Seeds use integer `daysTillHarvest` and no longer set `germinated`,
  `germinationRate`, or `flavorProfile`.
- Strains no longer set `gennetics`.
- Seed-to-strain relations are created before plants so provenance is valid.

The fixtures remain idempotent and refuse to run in production unless
`SEED_DEMO_DATA=true`.

---

## 6. Files changed

| Area | Files |
|---|---|
| Schema / migration | `prisma/schema.prisma`, `prisma/migrations/20261107120000_phase7_traceability_model/migration.sql` |
| Seed | `prisma/seed.ts` |
| Plants | DTOs (`create`, `update`, `plant`, `plant-details`, growth-log response), repository and growth-log repository, service, controller, module exports, repository types/interfaces |
| Harvests | controller endpoints, service validation and computed yield, repository includes/aggregate, details DTO, numeric DTOs, timeline `createdAt` |
| Seeds | schema-facing DTOs, repository derived germination and unique identifiers, service strain immutability and date validation |
| Strains | repository/service/DTOs derive plants through seeds for counts, details, and dependents |
| Ownership | seed, harvest, and mother-plant ownership checks |
| Tests | unit specs for all changed services/controllers/repositories/DTOs and the mocked E2E fixture |
| Docs | `docs/PHASE_7_RESULTS.md`, `docs/PROJECT_MAP.md`, `README.md`, `.opencode/skills/sprout-trace-api/SKILL.md` |

---

## 7. Verification

| Check | Result |
|---|---|
| `prisma:format` | passed |
| `prisma:validate` | passed |
| `prisma:generate` | passed |
| `tsc --noEmit -p tsconfig.build.json` | passed |
| `lint:ci` | 0 errors, 1 pre-existing `sonarjs/no-duplicate-string` warning in `src/auth/guards/firebase-auth.guard.spec.ts` |
| `test -- --runInBand` | 33/33 suites, 203/203 tests passed |
| `test:e2e -- --runInBand` | 1/1 suite, 5/5 tests passed |
| `build` | passed |
| Migration execution | **applied** to Neon `sprout-trace-prd` on 2026-11-20 |
| Phase 7 check constraints | **26/26 validated**, 0 failed, 0 remaining |
| `db:seed` | **not run against the shared database** — deferred; requires explicit approval |

The E2E health failure log is expected: the suite deliberately exercises the
`503` readiness path.

### API contract validation

The final contract pass fixed the following frontend-facing gaps:

- growth-log and timeline `POST` endpoints now return their documented DTOs,
  with all detail relations loaded;
- plant and strain create/update responses echo the full scalar resource;
- plant `status`, `health`, `propagationType`, strain `type`/`difficulty`/`yield`,
  harvest `status`/`harvestType`/`qualityGrade`, timeline `event`, growth-log
  `type`/`phase`/`scope`, and all filter enums are explicit in OpenAPI;
- `GET /api/v1/metadata/enums` exposes every domain enum value in one response;
- THC/CBD are validated to `0..100`, and the media signature endpoint documents
  its response shape;
- nullable plant dates (`floweringDate`, `expectedFloweringDate`,
  `lastWateredAt`, `nextWateringAt`) can be cleared with `null` on `PATCH`.

---

## 8. Deferred work and operational notes

- Phase 4, Phase 6, and Phase 7 migrations are applied to the current Neon
  database in order.
- All 26 Phase 7 check constraints are validated. A fresh environment must run
  `npm run prisma:validate-constraints` after `migrate deploy`.
- The pre-migration audit still applies to any new database:
  - `Plant.strainId` values that differ from `Seed.strainId`;
  - plant-attributed growth logs whose `harvestId` differs from the plant's;
  - duplicate `[userId, inscriptionCode]` and
    `[userId, strainId, batchNumber]` seed rows.
- No production backfill has been run. The current Neon database contains
  disposable test data.
- Phase 6 and Phase 7 changes are committed on
  `feature/open-code-refactors`; no pull request has been created.
- Demo seed was not run against the shared database; it requires explicit
  approval.

---

## 9. Rollback notes

The migration is destructive: it drops `Plant.strainId`, `Seed.germinated`,
`Seed.germinationRate`, `Seed.flavorProfile`, and `Strain.gennetics`, and changes
column types. Take a database backup before applying it. A rollback requires a
reverse migration that:

1. Re-adds the dropped columns and backfills them from their replacements
   (`strainId` from `Seed.strainId`; germination from plant counts; flavor from
   `Seed.flavor`; genetics from `Strain.genetics`).
2. Casts the normalized numeric columns back to text if the old API contract is
   required.
3. Drops the growth-log trigger and function, the check constraints, the clone
   foreign key/index, the unique seed indexes, and the
   `PlantPropagationType` enum.

Because the migration is live on the current Neon database, a rollback there
requires a tested reverse migration and a database backup.
