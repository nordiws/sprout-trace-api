# Phase 9 Plan — Plant propagation-type filter

**Status:** Implemented and verified — see `docs/PHASE_9_RESULTS.md`
**Date:** 2026-11-28
**Implemented:** 2026-11-30
**Repository:** `sprout-trace-api`
**Scope:** one optional list filter on `GET /plants`. No schema change, no
migration, no seeding, no provider change.

---

## 1. Why this phase exists

Frontend work package **WP-74** (provenance filters and badges) is complete
except for filtering the plant list by propagation type. The blocker is purely
contract-side:

- `Plant.propagationType PlantPropagationType @default(SEED)` already exists in
  `prisma/schema.prisma`.
- `PlantDTO` and `PlantDetailsDTO` already return `propagationType`.
- `PlantFiltersDTO` only accepts `status`, `health`, `strainId`, `harvestId`,
  and `search`, so `GET /plants?propagationType=CLONE` is silently ignored.

This is the last missing backend capability for WP-74 and is an `S`-effort
change (< 2 h).

---

## 2. API contract delta

```
GET /plants?propagationType=SEED|CLONE
```

| Property               | Value                                                                        |
| ---------------------- | ---------------------------------------------------------------------------- |
| Optional               | yes                                                                          |
| Type                   | single enum value                                                            |
| Validation             | `@IsEnum(PlantPropagationType)` via the global `ValidationPipe`              |
| Invalid value          | `400 Bad Request` (existing validation envelope)                             |
| Combination            | ANDed with `status`, `health`, `strainId`, `harvestId`, `search`, pagination |
| Response               | unchanged (`{ pagination, data }`, `data[].propagationType` already present) |
| Backward compatibility | omitting the parameter keeps current behaviour                               |

**Decision:** accept a single value, not a comma-separated list. This matches the
existing `status` and `health` filters and `GET /strains?type`. The frontend only
needs an All / Seed / Clone select.

---

## 3. Workstream A — implementation

### A1. `src/plants/dto/plant-filter.dto.ts`

Add the Prisma enum import and one optional property:

```ts
import { PlantHealth, PlantPropagationType, PlantStatus } from '@prisma/client'

// inside PlantFiltersDTO, after `health`
@ApiProperty({ enum: PlantPropagationType, required: false })
@IsOptional()
@IsEnum(PlantPropagationType)
propagationType?: PlantPropagationType
```

No `@Transform` or custom coercion is needed: the enum values are uppercase
strings and match the wire format.

### A2. `src/plants/repository/plants.repository.ts`

In `findAllWithStrainSeedHarvest`, destructure the new filter and spread it into
the `where` clause:

```ts
const {
  page = 1,
  limit = 10,
  status,
  health,
  propagationType,
  strainId,
  harvestId,
  search,
} = filters

const where: Prisma.PlantWhereInput = {
  userId,
  active: true,
  ...(status && { status }),
  ...(health && { health }),
  ...(propagationType && { propagationType }),
  ...(strainId && { seed: { strainId } }),
  ...(harvestId && { harvestId }),
  ...(search && {
    OR: [
      /* unchanged */
    ],
  }),
}
```

This keeps the hard rules intact: `userId` and `active: true` remain
unconditional, and the new predicate is additive.

### A3. Files that need no change

- `plants.controller.ts` — `@Query() filters: PlantFiltersDTO` already forwards
  the whole DTO.
- `plants.service.ts` — `findAll` passes the DTO straight to the repository.
- `plant.dto.ts`, `plant-details.dto.ts`, `plant-response.dto.ts` — the response
  already includes `propagationType`.
- Prisma schema, migrations, seed, Swagger setup — untouched; the decorator
  update is enough for the OpenAPI document.

---

## 4. Workstream B — tests

### B1. New `src/plants/dto/plant-filter.dto.spec.ts`

Use `plainToInstance` + `validate` from `class-validator`, following the pattern
in `create-plant-growth.dto.spec.ts`.

Cases:

1. accepts `propagationType: 'SEED'` and `'CLONE'` with zero errors;
2. rejects `propagationType: 'GRAFT'` with an `isEnum` error;
3. omits the property cleanly (optional).

### B2. `src/plants/repository/plants.repository.spec.ts`

Add to the existing `findAllWithStrainSeedHarvest` block:

1. includes `propagationType: 'CLONE'` in both `plant.count` and
   `plant.findMany` `where` when supplied;
2. does **not** include a `propagationType` key when omitted;
3. combines `propagationType` with `status`/`health`/`harvestId` in the same
   `where` object (guards against accidental key overwrite).

### B3. `test/app.e2e-spec.ts`

Add two cases to the plants list suite:

1. `GET /plants?propagationType=CLONE` → `200`, and the Prisma mock received
   `where: expect.objectContaining({ propagationType: 'CLONE' })`.
2. `GET /plants?propagationType=GRAFT` → `400`, proving enum validation reaches
   the HTTP layer.

`plants.service.spec.ts` and `plants.controller.spec.ts` need no new cases —
the filter is pure pass-through and already covered by the "called with filters"
assertions.

---

## 5. Workstream C — documentation

| File                                         | Change                                                                                                                       |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `docs/PHASE_9_PLAN.md`                       | Add this plan.                                                                                                               |
| `docs/PHASE_9_RESULTS.md`                    | Add after implementation: changed files, verification counts, remaining gaps.                                                |
| `docs/PROJECT_MAP.md`                        | Plants row in **List filters** → add `propagationType`.                                                                      |
| `docs/REFACTORING_WORK_PLAN.md`              | Top status → Phases 0–9; add a Phase 9 section linking to this plan and the results file; note Phase 9 is the WP-74 unblock. |
| `README.md`                                  | Only if the endpoint/filter list is mentioned; it currently is not, so no change expected.                                   |
| `.opencode/skills/sprout-trace-api/SKILL.md` | No change — it does not enumerate plant list filters.                                                                        |

### Cross-repo note (frontend repository)

`docs/API_CONTRACT.md` and the WP-74 closure belong to the frontend repo and are
**not** part of this phase. Once this endpoint ships, the frontend follow-up is:

1. remove known gap 10 from `docs/API_CONTRACT.md`;
2. add `propagationType` to `PlantFilters` in `src/types/index.ts`;
3. send the parameter from `src/hooks/usePlants.ts`;
4. add the All / Seed / Clone select to `src/pages/Plants.tsx` using the existing
   `plants.filterByPropagation` i18n key;
5. mark WP-74 done in `docs/REFACTORING_WORK_PLAN.md`.

---

## 6. Verification

Run from the repository root using direct Node binaries:

```bash
node ./node_modules/typescript/bin/tsc --noEmit -p tsconfig.json
node ./node_modules/jest/bin/jest.js
node ./node_modules/jest/bin/jest.js --config ./test/jest-e2e.json
node ./node_modules/eslint/bin/eslint.js "{src,apps,libs,test,scripts}/**/*.ts"
node ./node_modules/@nestjs/cli/bin/nest.js build
node ./node_modules/prisma/build/index.js validate
```

Expected: no type errors, all unit and e2e suites green, 0 lint errors, build
passes, Prisma schema validates. No `migrate` command is required because there
is no schema change.

---

## 7. Suggested commit sequence

1. `feat(plants): filter the plant list by propagation type` — DTO, repository,
   and tests.
2. `docs: add Phase 9 plan and results for the propagation filter` — docs
   updates and results file.

---

## 8. Out of scope

- Multi-value propagation filters (`SEED,CLONE`) or a generic filter-array
  convention.
- Filtering by `motherPlantId` or clone lineage depth.
- Frontend wiring — tracked as the WP-74 remainder in the frontend repo.
- The other outstanding backend gaps (`imagePublicId` persistence, Cloudinary
  asset cleanup) — they need their own phase and contract decisions.
- Any schema, migration, seed, auth, media, or provider change.

---

## 9. Risks

| Risk                                                         | Mitigation                                                                                                                |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| Filter silently ignored because the query param name differs | Contract fixed as `propagationType`, matching the Prisma field and response field.                                        |
| Enum drift between Prisma and the API                        | `@IsEnum(PlantPropagationType)` reads the generated enum directly; `GET /metadata/enums` already exposes the same values. |
| New predicate accidentally drops `userId`/`active` scoping   | Tests assert the full `where` object, including `userId` and `active: true`.                                              |
| Invalid value returns a 500 instead of 400                   | Explicit `400` e2e case.                                                                                                  |
