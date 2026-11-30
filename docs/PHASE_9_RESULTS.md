# Phase 9 Results - Plant propagation-type filter

**Status:** Completed and verified
**Date:** 2026-11-30
**Scope:** add an optional `propagationType` filter to `GET /plants` so the
frontend can finish WP-74 (provenance filters and badges). No schema change, no
migration, no seeding, and no provider change.

---

## 1. API contract

```text
GET /plants?propagationType=SEED|CLONE
```

- The parameter is optional; omitting it keeps the existing behavior.
- It accepts one `PlantPropagationType` enum value.
- Invalid values return `400 Bad Request` through the existing validation
  envelope.
- It is ANDed with `status`, `health`, `strainId`, `harvestId`, `search`, and
  pagination.
- The response shape is unchanged; `data[].propagationType` was already present.
- The query remains scoped by `userId` and `active: true`.

---

## 2. Implementation

### DTO

`src/plants/dto/plant-filter.dto.ts` now accepts:

```ts
@ApiProperty({ enum: PlantPropagationType, required: false })
@IsOptional()
@IsEnum(PlantPropagationType)
propagationType?: PlantPropagationType
```

The decorator also adds the parameter to the generated OpenAPI document.

### Repository

`findAllWithStrainSeedHarvest` destructures `propagationType` and adds:

```ts
...(propagationType && { propagationType })
```

to the `Prisma.PlantWhereInput`. The unconditional `userId` and `active: true`
scope is unchanged.

### Tests

- Added `src/plants/dto/plant-filter.dto.spec.ts` for valid `SEED` / `CLONE`
  values, invalid `GRAFT`, and omission.
- Added repository tests for filtering by propagation type and combining it with
  `status`, `health`, and `harvestId`.
- Added E2E coverage for `GET /plants?propagationType=CLONE` and an invalid
  `GRAFT` value returning `400`.
- Fixed a pre-existing partial `Harvest` cast in
  `src/harvests/harvests.service.spec.ts` so the full TypeScript check passes.

### Documentation

- `docs/PROJECT_MAP.md` now lists `propagationType` in the plant list filters.
- `docs/REFACTORING_WORK_PLAN.md` records Phase 9 as completed and verified.
- `docs/PHASE_9_PLAN.md` is marked implemented.

---

## 3. Verification

Commands were run from the repository root on 2026-11-30.

| Check | Result |
|---|---|
| `tsc --noEmit -p tsconfig.json` | passed |
| `jest --runInBand` | 35/35 suites, 216/216 tests passed |
| `jest --config ./test/jest-e2e.json --runInBand` | 1/1 suite, 7/7 tests passed |
| `eslint "{src,apps,libs,test,scripts}/**/*.ts"` | 0 errors, 1 pre-existing `sonarjs/no-duplicate-string` warning |
| `nest build` | passed |
| `prisma validate` | schema valid |
| `prisma migrate status` | 12 migrations; `Database schema is up to date!` |
| Migration required | none; no schema change |

The E2E health failure log is expected: the suite deliberately exercises the
`503` readiness path.

---

## 4. Remaining frontend work

The backend blocker is closed. The frontend follow-up remains in the frontend
repository:

1. Remove known gap 10 from `docs/API_CONTRACT.md`.
2. Add `propagationType` to `PlantFilters` in `src/types/index.ts`.
3. Send the parameter from `src/hooks/usePlants.ts`.
4. Add the All / Seed / Clone select to `src/pages/Plants.tsx` using the existing
   `plants.filterByPropagation` i18n key.
5. Mark WP-74 done in the frontend work plan.

No backend migration, seed, auth, media, or provider change is needed.

---

## 5. Changed files

- `docs/PHASE_9_PLAN.md`
- `docs/PHASE_9_RESULTS.md` (new)
- `docs/PROJECT_MAP.md`
- `docs/REFACTORING_WORK_PLAN.md`
- `src/harvests/harvests.service.spec.ts`
- `src/plants/dto/plant-filter.dto.ts`
- `src/plants/dto/plant-filter.dto.spec.ts` (new)
- `src/plants/repository/plants.repository.ts`
- `src/plants/repository/plants.repository.spec.ts`
- `test/app.e2e-spec.ts`
