# Phase 6 Results — Data-model normalization

**Status:** Completed, committed, and applied to the current Neon database on
2026-11-20. Phase 7 followed in `docs/PHASE_7_RESULTS.md`.

**Scope:** IMP-07 (`HarvestType` rename), IMP-08 (numeric normalization),
realistic seed fixtures, and explicit decisions for `Plant.harvestId` and the
`Strain` → `Harvest` relation.

---

## 1. Breaking changes under `/api/v1`

Phase 6 intentionally changes request/response types without adding `/api/v2`.

| Area | Before | After |
|---|---|---|
| `HarvestType` | `FOTO_PERIODICA`, `AUTOMATICA` | `PHOTOPERIOD`, `AUTOFLOWER` |
| `Strain.thc` / `Strain.cbd` | required strings (for example `"20%"`) | required numbers in requests; nullable numbers in responses |
| `Seed.harvestYear` | required string | required integer in requests; nullable integer in responses |
| `Harvest.totalYield` | optional string (for example `"120 g"`) | optional number, grams |
| `Plant.ph`, `ec`, `temperature`, `humidity` | optional strings | optional numbers |
| `Plant.wetWeight`, `dryWeight` | optional strings | optional numbers, grams |

`UpdatePlantDTO` now validates the environment and weight fields as numbers.
`SeedFiltersDTO.harvestYear` is an integer and the repository filters with exact
equality instead of a case-insensitive `contains`.

### Unit conventions

| Field | Unit |
|---|---|
| `Strain.thc`, `Strain.cbd` | percent |
| `Harvest.totalYield` | grams |
| `Plant.wetWeight`, `Plant.dryWeight` | grams |
| `Plant.temperature` | Celsius |
| `Plant.humidity` | percent |
| `Plant.ec` | mS/cm |
| `Plant.ph` | pH scale (unitless) |

---

## 2. Prisma schema and migration

Schema changes in `prisma/schema.prisma`:

- `HarvestType` values are `PHOTOPERIOD` and `AUTOFLOWER`.
- `Strain.thc` / `cbd` → `Decimal? @db.Decimal(6, 2)`.
- `Seed.harvestYear` → `Int?`.
- `Harvest.totalYield` → `Decimal? @db.Decimal(12, 2)`.
- `Plant.wetWeight` / `dryWeight` → `Decimal? @db.Decimal(12, 2)`.
- `Plant.ph` → `Decimal? @db.Decimal(4, 2)`.
- `Plant.ec` → `Decimal? @db.Decimal(6, 2)`.
- `Plant.temperature` / `humidity` → `Decimal? @db.Decimal(5, 2)`.

Migration: `prisma/migrations/20261104130000_phase6_numeric_normalization_and_harvest_type/migration.sql`.

The migration:

1. Renames the two enum values in place with `ALTER TYPE ... RENAME VALUE`, so
   existing harvest rows keep their values.
2. Extracts the first numeric token from each legacy text value.
3. Converts values containing `kg` to grams for `totalYield`, `wetWeight`, and
   `dryWeight`.
4. Converts `harvestYear` from the first four-digit year in the text.
5. Stores unparseable values as `NULL`.
6. Drops `NOT NULL` from `Strain.thc`, `Strain.cbd`, and `Seed.harvestYear` so
   legacy invalid rows do not block the migration.

The create DTOs still require `thc`, `cbd`, and `harvestYear`; the nullable
database columns only accommodate legacy rows whose old text values could not be
parsed.

> **Applied:** the migration was executed against the Neon database
> `sprout-trace-prd` on 2026-11-20. For a new environment, still validate it
> against a disposable PostgreSQL 16 database and audit existing data before
> applying it. Do not run it against production without explicit approval.

---

## 3. Model decisions

### `Plant.harvestId` stays required

A plant is still created inside a harvest cycle. `PlantGrowthLog.harvestId` is
also required, so making `Plant.harvestId` optional would require a broader
change to growth-log creation and ownership rules. The current model stays as-is
and is documented in `docs/PROJECT_MAP.md` and the project skill.

### `Strain` → `Harvest` stays derived through `Plant`

There is no direct `Harvest.strainId`. A harvest can contain multiple strains, so
the existing derived relation (`Strain` → `Plant` → `Harvest`) remains the source
of truth. `StrainDetailsDTO.totalHarvests` continues to count distinct harvests
through the strain's plants.

---

## 4. Seed fixtures

`prisma/seed.ts` now replaces the Phase 5 placeholder with idempotent demo
fixtures:

- One demo user (`sprout-trace-demo-user`).
- Two strains: Blue Dream and Northern Lights Auto.
- Two seed batches with numeric `harvestYear` values.
- Two harvests: an in-progress photoperiod run and a completed autoflower trial.
- Two plants with numeric pH, EC, temperature, humidity, wet weight, and dry
  weight values.
- Measurement and nutrient growth logs.
- Harvest timeline events.

Every record is upserted by a stable unique key, so repeated runs do not create
duplicates. The script refuses to run when `NODE_ENV=production` unless
`SEED_DEMO_DATA=true` is set explicitly.

---

## 5. Files changed

| Area | Files |
|---|---|
| Schema / migration | `prisma/schema.prisma`, `prisma/migrations/20261104130000_phase6_numeric_normalization_and_harvest_type/migration.sql` |
| Seed | `prisma/seed.ts` |
| Strains | `src/strains/dto/create-strain.dto.ts`, `strain.dto.ts`, `strain-item.dto.ts`, `strain-details.dto.ts` |
| Seeds | `src/seeds/dto/create-seed.dto.ts`, `seed-item.dto.ts`, `seed-details.dto.ts`, `seed-filter.dto.ts`, `src/seeds/repository/seeds.repository.ts` |
| Harvests | `src/harvests/dto/create-harvest.dto.ts`, `harvest.dto.ts`, `harvest-details.dto.ts` |
| Plants | `src/plants/dto/plant-details.dto.ts`, `src/plants/dto/update-plant.dto.ts` |
| Tests | DTO/service/repository specs updated for numeric values and the enum rename |
| Docs / config | `docs/PHASE_6_RESULTS.md`, `docs/REFACTORING_WORK_PLAN.md`, `docs/PROJECT_MAP.md`, `README.md`, `.env.example`, `.opencode/skills/sprout-trace-api/SKILL.md` |

---

## 6. Verification

| Check | Result |
|---|---|
| `npm run prisma:format` | passed |
| `npm run prisma:validate` | passed |
| `npm run prisma:generate` | passed |
| `npx tsc --noEmit -p tsconfig.json` | passed |
| `npm run lint:ci` | 0 errors, 1 pre-existing `sonarjs/no-duplicate-string` warning in `src/auth/guards/firebase-auth.guard.spec.ts` |
| `npm run test -- --runInBand` | 33/33 suites, 192/192 tests passed |
| `npm run test:e2e -- --runInBand` | 1/1 suite, 5/5 tests passed |
| `npm run build` | passed |
| Migration execution | **applied** to Neon `sprout-trace-prd` on 2026-11-20 |
| `npm run db:seed` | **not run against the shared database** — deferred; requires explicit approval |
| Production seed guard | verified: `NODE_ENV=production` without `SEED_DEMO_DATA=true` exits with the expected refusal |

The E2E health failure log is expected: the suite deliberately exercises the
`503` readiness path.

---

## 7. Deferred work

The following were outside Phase 6 and were completed in Phase 7:

- Dropping `Seed.flavorProfile` and `Strain.gennetics` after a data audit.
- Normalizing numeric strings in `GrowthMeasurementLog` and `NutrientLog`
  (`temperature`, `humidity`, `ph`, `ec`, `ecValue`).
- Normalizing harvest drying/curing fields (`dryingTemperature`,
  `dryingHumidity`, `moistureContent`, `trimLoss`).

Still intentionally deferred:

- Adding a `/api/v2` contract or a compatibility layer.
- Running a production backfill; the current Neon database contains disposable
  test data.

---

## 8. Rollback notes

The migration is destructive in the sense that it changes column types and
drops `NOT NULL`. Before applying it to a new environment, take a database
backup. A rollback would need a reverse migration that casts numeric values back
to text and restores the old enum values; the enum rename can be reversed with
`ALTER TYPE ... RENAME VALUE`. The migration is live on the current Neon
database, so a rollback there requires a tested reverse migration and a backup.
