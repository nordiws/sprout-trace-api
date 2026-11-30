# Phase 10 Results — Persisted image public IDs and Cloudinary cleanup

**Status:** Completed and verified
**Date:** 2026-11-30
**Scope:** persist `Plant.imagePublicId`, scope upload signatures per user, and
delete replaced or soft-deleted Cloudinary assets. Additive migration only; no
seeding and no provider switch.

---

## 1. API contract

```text
POST   /plants            imagePublicId?: string | null
PATCH  /plants/:id        imagePublicId?: string | null
GET    /plants            data[].imagePublicId?: string
GET    /plants/:id        imagePublicId?: string

GET    /media/signature/:folder
       -> folder: "<folder>/<userId>"
```

- `imagePublicId` is optional; omitting it keeps the existing behavior.
- `null` clears the stored public ID and deletes the previous asset.
- A non-null value must start with `plants/<authenticated userId>/`, otherwise
  `400 Bad Request`.
- The signature response shape is unchanged; only the returned `folder` value is
  now user-scoped. This applies to every `MediaFolder` value, not just `plants`.
- `imageUrl` remains an independent optional string.

---

## 2. Implementation

### Schema and migration

- Added `Plant.imagePublicId String?`.
- Added the additive migration
  `prisma/migrations/20261130120000_phase10_plant_image_public_id/migration.sql`:

```sql
ALTER TABLE "Plant" ADD COLUMN "imagePublicId" TEXT;
```

- Applied with `prisma migrate deploy`; no backfill and no `db push`.
- Regenerated the Prisma client with `prisma generate`.

### DTOs and responses

- `CreatePlantDTO` accepts `imagePublicId` with `@IsString()` and
  `@MaxLength(255)` and copies it into `toEntity`.
- `UpdatePlantDTO` inherits the field through `PartialType(CreatePlantDTO)`.
- `PlantDTO` and `PlantDetailsDTO` map `imagePublicId` in list and detail
  responses.

### Repository

`plants.repository.update` forwards `imagePublicId` in its explicit `data`
block. `undefined` leaves the column unchanged; `null` clears it.

### Media ownership

- `IMediaProvider.generateSignature(folder, userId)` signs
  `<folder>/<userId>` and returns that scoped folder.
- `IMediaProvider.deleteAsset(publicId)` deletes the Cloudinary asset with
  `invalidate: true`.
- `MediaService` forwards both operations; `MediaModule` exports the service.
- `MediaController` passes the authenticated user ID to the signature call.

### Cleanup

`PlantsService` now:

- validates `imagePublicId` against `plants/<userId>/` on create and update;
- deletes the previous asset after a successful update when the value changes or
  is cleared;
- deletes the current asset after a successful soft delete;
- logs and swallows Cloudinary failures so cleanup never fails the request.

Database writes happen before asset deletion. A failed deletion leaves an orphan
asset; a failed write never deletes anything.

### Tests

- DTO tests for copying, omission, and non-string rejection.
- Detail mapper test for `imagePublicId`.
- Repository test for forwarding the field.
- Service tests for owned IDs, foreign IDs, replacement, clearing, soft delete,
  and cleanup failure.
- Media controller and service tests for the scoped folder and deletion.
- E2E tests for the scoped signature folder, create, foreign-ID rejection,
  replacement cleanup, and soft-delete cleanup.

---

## 3. Verification

Commands were run from the repository root on 2026-11-30.

| Check | Result |
|---|---|
| `tsc --noEmit -p tsconfig.json` | passed |
| `jest --runInBand` | 35/35 suites, 227/227 tests passed |
| `jest --config ./test/jest-e2e.json --runInBand` | 1/1 suite, 12/12 tests passed |
| `eslint "{src,apps,libs,test,scripts}/**/*.ts"` | 0 errors, 1 pre-existing `sonarjs/no-duplicate-string` warning |
| `nest build` | passed |
| `prisma validate` | schema valid |
| `prisma generate` | client regenerated |
| `prisma migrate status` | 13 migrations; `Database schema is up to date!` |
| Demo seed | not run |

The E2E health failure log is expected: the suite deliberately exercises the
`503` readiness path.

---

## 4. Migration and operational notes

- The migration is additive and nullable, so it is safe for existing rows.
- Existing Cloudinary assets are not backfilled. Rows created before this phase
  have no `imagePublicId`, so their assets cannot be cleaned automatically.
- Asset deletion is irreversible. There is no restore endpoint.
- `docs/OPERATIONS.md` records the additive migration and deletion behavior.

---

## 5. Remaining frontend work

The backend blocker is closed. The frontend follow-up remains in the frontend
repository:

1. Remove known gap 4 from `docs/API_CONTRACT.md`.
2. Widen `StorageSignatureResponse.folder` from `MediaFolder` to `string` in
   `src/services/cloudinaryService.ts` (cosmetic; the runtime already uses the
   returned value).
3. Verify that uploads continue to use the returned `folder` value.

The backend assumes the frontend already sends `imagePublicId` and uploads to the
returned folder. That assumption should be verified in the frontend repository.

---

## 6. Changed files

- `prisma/schema.prisma`
- `prisma/migrations/20261130120000_phase10_plant_image_public_id/migration.sql`
- `src/plants/dto/create-plant.dto.ts`
- `src/plants/dto/create-plant.dto.spec.ts`
- `src/plants/dto/plant.dto.ts`
- `src/plants/dto/plant-details.dto.ts`
- `src/plants/dto/plant-details.dto.spec.ts`
- `src/plants/repository/plants.repository.ts`
- `src/plants/repository/plants.repository.spec.ts`
- `src/plants/plants.service.ts`
- `src/plants/plants.service.spec.ts`
- `src/plants/plants.module.ts`
- `src/media/interface/media-provider.interface.ts`
- `src/media/provider/cloudinary.provider.ts`
- `src/media/media.service.ts`
- `src/media/media.service.spec.ts`
- `src/media/media.controller.ts`
- `src/media/media.controller.spec.ts`
- `src/media/media.module.ts`
- `src/media/dto/storage-signature-response.dto.ts`
- `src/strains/strains.service.spec.ts`
- `test/app.e2e-spec.ts`
- `docs/PHASE_10_PLAN.md`
- `docs/PHASE_10_RESULTS.md`
- `docs/PHASE_11_PLAN.md` (revision)
- `docs/PROJECT_MAP.md`
- `docs/REFACTORING_WORK_PLAN.md`
- `docs/OPERATIONS.md`
- `README.md`
- `.opencode/skills/sprout-trace-api/SKILL.md`
