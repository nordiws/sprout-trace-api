# Phase 10 Plan — Persisted image public IDs and Cloudinary cleanup

**Status:** Implemented and verified — see `docs/PHASE_10_RESULTS.md`
**Date:** 2026-11-30
**Implemented:** 2026-11-30
**Repository:** `sprout-trace-api`
**Scope:** persist `Plant.imagePublicId`, scope upload folders per user, and
delete replaced/soft-deleted Cloudinary assets. Additive migration only. No
seeding, no destructive change, and no provider switch.

---

## 1. Why this phase exists

Frontend contract gap 4: plant create/update accept `imageUrl` only. The global
`ValidationPipe({ whitelist: true })` silently strips `imagePublicId`, so the
API can never delete or replace a Cloudinary asset. Every removed or replaced
photo stays in the account forever.

The frontend already does its half:

- `toPlantPayload` sends `imagePublicId`;
- `normalizePlant` reads `imagePublicId`;
- the edit form clears both fields when the photo is removed.

So this phase is backend-only and immediately improves the existing UI.

Two related risks are handled here as well:

1. **Cross-tenant asset deletion.** A client-supplied public ID must not be able
   to delete another user's asset. Uploads are currently signed for the shared
   `plants` folder, so public IDs are not user-scoped.
2. **Failed cleanup breaking writes.** Cloudinary errors must never fail a
   database write or a delete request.

---

## 2. Decisions

| # | Decision | Rationale |
|---|---|---|
| D1 | Store `imagePublicId` on `Plant` only | `Plant` is the only model with `imageUrl`; replicate the pattern if images are added elsewhere. |
| D2 | Sign uploads into a per-user folder `<folder>/{userId}` | Makes cleanup safe and attributable. The frontend uploads to the `folder` returned by the signature endpoint, so no frontend upload-path change is required. |
| D3 | Reject public IDs outside `plants/{userId}/` with `400` | Prevents deleting another tenant's asset. No legacy IDs exist because `imagePublicId` was never persisted. |
| D4 | Cleanup is post-commit and best-effort | Log and continue on Cloudinary failure; never roll back a successful DB write. |
| D5 | Delete the previous asset on replacement, and the current asset on soft-delete | There is no restore endpoint, so soft-delete is final from the user's perspective. |
| D6 | `imageUrl` without `imagePublicId` is allowed | Supports external URLs and legacy rows; such images are simply never cleaned up. |

---

## 3. Contract delta

```text
POST   /plants            imagePublicId?: string | null
PATCH  /plants/:id        imagePublicId?: string | null
GET    /plants            data[].imagePublicId?: string
GET    /plants/:id        imagePublicId?: string

GET    /media/signature/:folder
       -> folder: "<folder>/<userId>"   (was "<folder>")
```

- `imagePublicId` is optional; omitting it keeps current behaviour.
- `null` clears the stored public ID (and deletes the previous asset).
- A non-null value must start with `plants/<authenticated userId>/`, otherwise
  `400 Bad Request`.
- The signature response keeps its shape; only the `folder` value changes.
- `imageUrl` remains an independent optional string.

---

## 4. Workstream A — schema and migration

### A1. `prisma/schema.prisma`

```prisma
model Plant {
  // ...
  imageUrl        String?
  imagePublicId   String?
  // ...
}
```

No index is needed: rows are always read by `id`/`userId`.

### A2. Migration

The migration is a single additive statement:

```sql
ALTER TABLE "Plant" ADD COLUMN "imagePublicId" TEXT;
```

It is non-destructive and needs no backfill. Apply with `migrate deploy` per
`docs/OPERATIONS.md`; do not use `db push`. Do not run `migrate dev` against the
shared Neon database: it can apply the migration immediately and may require a
shadow database. Generate the SQL with `migrate diff` or add it as a committed
migration, then run:

```powershell
node ./node_modules/prisma/build/index.js migrate deploy
node ./node_modules/prisma/build/index.js generate
```

---

## 5. Workstream B — DTOs and responses

### B1. `src/plants/dto/create-plant.dto.ts`

```ts
@IsOptional()
@IsString()
@MaxLength(255)
imagePublicId?: string | null
```

Add `imagePublicId: this.imagePublicId` to `toEntity`. `UpdatePlantDTO` extends
`PartialType(CreatePlantDTO)`, so it inherits the field with no extra work.

Note: `@IsOptional()` skips validation for both `undefined` and `null`, so `null`
clears the value while `@IsString()` still rejects numbers and objects.

### B2. `src/plants/dto/plant.dto.ts` and `plant-details.dto.ts`

Add `imagePublicId?: string` and map `imagePublicId: entity.imagePublicId ?? undefined`
in both mappers.

### B3. `src/plants/repository/plants.repository.ts`

Add `imagePublicId: data.imagePublicId` to the explicit `data` block in `update`.
`undefined` is ignored by Prisma; `null` clears the column.

---

## 6. Workstream C — media ownership and cleanup

### C1. Per-user folders

`src/media/interface/media-provider.interface.ts`

```ts
export interface IMediaProvider {
  generateSignature(folder: MediaFolder, userId: string): Promise<StorageSignatureResponse>
  deleteAsset(publicId: string): Promise<void>
}
```

`StorageSignatureResponse.folder` and `StorageSignatureResponseDTO.folder` become
`string` because the returned value is now `plants/<uuid>`.

`src/media/provider/cloudinary.provider.ts`

- `generateSignature(folder, userId)` signs `{ timestamp, folder: `${folder}/${userId}` }`
  and returns that scoped folder.
- `deleteAsset(publicId)` calls `cloudinary.uploader.destroy(publicId, { invalidate: true })`.

`src/media/media.service.ts`

- `getStorageSignature(folder, userId)` forwards the user ID.
- `deleteAsset(publicId)` delegates to the provider.

`src/media/media.controller.ts`

- Inject `@CurrentUser()` and pass `user.id` to the service.
- `MediaModule` must export `MediaService`.

### C2. `src/plants/plants.service.ts`

- Inject `MediaService`; import `MediaModule` in `PlantsModule`.
- Add a private helper:

```ts
private assertImagePublicId(userId: string, publicId?: string | null) {
  if (!publicId) return
  if (!publicId.startsWith(`plants/${userId}/`)) {
    throw new BadRequestException('Invalid image public ID')
  }
}
```

- `create`: call the helper before `plantsRepository.create`.
- `update`: call the helper on `dto.imagePublicId`, remember
  `previousPublicId = plant.imagePublicId`, run the update, then delete the
  previous asset when it exists and differs from the new value.
- `softDelete`: keep the plant returned by `getPlant`, soft-delete, then delete
  its asset.
- Add a best-effort helper so cleanup never throws (add
  `private readonly logger = new Logger(PlantsService.name)` to the class):

```ts
private async deleteAssetQuietly(publicId?: string | null) {
  if (!publicId) return
  try {
    await this.mediaService.deleteAsset(publicId)
  } catch (error) {
    this.logger.warn(`Cloudinary cleanup failed for ${publicId}: ${error}`)
  }
}
```

Ordering: database write first, asset deletion second. A failed deletion leaves
an orphan asset (acceptable); a failed write never deletes anything.

---

## 7. Workstream D — tests

### D1. DTO specs

- `create-plant.dto.spec.ts`: `imagePublicId` is copied into the entity; omitted
  stays undefined; a non-string value fails validation.
- `plant-details.dto.spec.ts` and any `PlantDTO` fixture: add
  `imagePublicId: null` / a value and assert the mapping.

### D2. Repository spec

- `update` forwards `imagePublicId` to `prisma.plant.update`.
- Existing "ignores undefined" behaviour still holds.

### D3. Service spec

| Case | Expectation |
|---|---|
| create with `plants/<userId>/a` | persists and no delete |
| create with `plants/<otherUserId>/a` | `BadRequestException`, no repository write |
| update replacing the image | old public ID deleted once |
| update without an image change | no delete |
| update clearing the image (`null`) | old public ID deleted |
| soft-delete with a public ID | asset deleted |
| provider throws during cleanup | request still succeeds |

### D4. Media specs

- Signature is signed for `<folder>/<userId>` and the scoped folder is returned.
- `deleteAsset` delegates to the provider.
- Controller passes the authenticated user ID.

### D5. E2E

- Override the media provider in `test/app.e2e-spec.ts`:

```ts
.overrideProvider('MEDIA_PROVIDER')
.useValue({ generateSignature: jest.fn(), deleteAsset: jest.fn() })
```

- `POST /plants` with an owned `imagePublicId` → `201` and the value is stored.
- `POST /plants` with another user's folder → `400`.
- `PATCH /plants/:id` replacing the image → `deleteAsset` called with the old ID.
- `DELETE /plants/:id` → `deleteAsset` called with the stored ID.
- The Prisma mock needs `plant.update` and `plant.create` entries for these cases.

The override is required: without it the e2e suite would make real Cloudinary
calls.

---

## 8. Workstream E — documentation

| File | Change |
|---|---|
| `docs/PHASE_10_PLAN.md` | Add this plan. |
| `docs/PHASE_10_RESULTS.md` | Add after implementation with verification counts. |
| `docs/PROJECT_MAP.md` | Add `imagePublicId` to the `Plant` model row; note the per-user signature folder under the media section. |
| `docs/REFACTORING_WORK_PLAN.md` | Status → Phase 10 complete; add the Phase 10 section and commit sequence. |
| `docs/OPERATIONS.md` | Note that the migration is additive and that asset deletion is irreversible. |
| `README.md` | Add the Phase 10 migration and image-public-ID contract notes. |
| `.opencode/skills/sprout-trace-api/SKILL.md` | Document the scoped media folder, deletion, and `imagePublicId`. |

### Cross-repo note (frontend repository)

After this ships:

1. remove known gap 4 from `docs/API_CONTRACT.md`;
2. widen `StorageSignatureResponse.folder` from `MediaFolder` to `string` in
   `src/services/cloudinaryService.ts` (cosmetic; runtime already uses the
   returned value);
3. nothing else is required — the payload and mapper already send and read
   `imagePublicId`.

---

## 9. Verification

```powershell
node ./node_modules/typescript/bin/tsc --noEmit -p tsconfig.json
node ./node_modules/jest/bin/jest.js
node ./node_modules/jest/bin/jest.js --config ./test/jest-e2e.json
node ./node_modules/eslint/bin/eslint.js "{src,apps,libs,test,scripts}/**/*.ts"
node ./node_modules/@nestjs/cli/bin/nest.js build
node ./node_modules/prisma/build/index.js validate
node ./node_modules/prisma/build/index.js generate
node ./node_modules/prisma/build/index.js migrate status
```

Manual check on a disposable/staging database:

1. `GET /media/signature/plants` returns `folder: "plants/<userId>"`.
2. Upload through the UI, create a plant, then `GET /plants/:id` shows
   `imagePublicId`.
3. Replace the photo: the old Cloudinary asset is gone, the new one exists.
4. Delete the plant: the current asset is gone.
5. Confirm another user's public ID is rejected with `400`.

---

## 10. Commit sequence

1. `feat(media): scope upload signatures per user` — provider, service,
   controller, DTOs, tests.
2. `feat(plants): persist image public IDs and clean up Cloudinary assets` —
   schema, migration, DTOs, service, repository, tests.
3. `docs: add Phase 10 plan and results` — docs updates.

---

## 11. Out of scope

- Images on seeds, strains, harvests, or avatars (no `imageUrl` columns today).
- Backfilling or migrating existing Cloudinary assets.
- A restore/undelete endpoint.
- A cleanup queue, retries, or periodic orphan sweeps.
- Signed upload presets, transformations, or CDN configuration.

---

## 12. Risks and rollback

| Risk | Mitigation |
|---|---|
| Cross-tenant asset deletion | Per-user signed folders plus a strict prefix check (D2/D3). |
| Cloudinary outage fails writes | Cleanup is post-commit, caught, and logged (D4). |
| Signature folder change breaks uploads | The frontend posts `signatureData.folder`, which now contains the scoped value. Verify manually. |
| E2E hits the real Cloudinary API | Override `MEDIA_PROVIDER` in the e2e module. |
| Irreversible asset deletion | No restore endpoint exists; document it in `OPERATIONS.md`. Dropping the column is safe, but deleted assets are not recoverable. |
