# Refactoring & Hardening Work Plan

**Status:** Phases 0–12 completed and verified; Phase 13 approved and in progress (13A/13B done, 13C pending)
**Date:** 2026-11-30
**Repository:** `sprout-trace-api`
**Baseline commit:** `e87964c`
**Scope:** Correctness, security, data integrity, performance, developer experience. No new product features.

> **Approval gate:** each phase starts only after explicit approval. Phase 1 results are in `docs/PHASE_1_RESULTS.md`; Phase 2 results are in `docs/PHASE_2_RESULTS.md`; Phase 3 results are in `docs/PHASE_3_RESULTS.md`; Phase 4 results are in `docs/PHASE_4_RESULTS.md`; Phase 5 results are in `docs/PHASE_5_RESULTS.md`; Phase 6 results are in `docs/PHASE_6_RESULTS.md`; Phase 7 results are in `docs/PHASE_7_RESULTS.md`; Phase 8 results are in `docs/PHASE_8_RESULTS.md`; Phase 9 results are in `docs/PHASE_9_RESULTS.md`; Phase 10 results are in `docs/PHASE_10_RESULTS.md`; Phase 11 results are in `docs/PHASE_11_RESULTS.md`; Phase 12 results are in `docs/PHASE_12_RESULTS.md`. Phase 13 is approved in `docs/PHASE_13_PLAN.md` with staged delivery 13A → 13B → 13C.

---

## 1. How to read this plan

- **P0 / Critical** — tenant isolation, data loss, or exploitable behavior.
- **P1 / High** — a common request returns a 500, corrupts data, or the build/test baseline is broken.
- **P2 / Medium** — inconsistent contracts, stale interfaces, performance degradation, operational gaps.
- **P3 / Low** — polish, naming, documentation, dead code.
- **Effort:** `S` < 2 h · `M` 2–6 h · `L` 1–2 d · `XL` > 2 d.

**Important baseline note:** `node_modules` is absent, so lint/tests were **not** executed during this audit. All findings are static. Phase 0 exists specifically to capture the real baseline before changing behavior.

---

## 2. Executive summary

| Category | Count | Highest severity |
|---|---:|---|
| Security & data integrity | 8 | **P0** cross-tenant relation injection |
| Correctness bugs | 13 | **P1** plant creation 500, seed update 500 |
| Contract / consistency | 12 | **P2** stale repository interfaces |
| Performance | 6 | **P2** over-fetching growth logs and timelines |
| Tooling / operations | 9 | **P1** lint/test baseline drift |
| Data-model cleanup | 5 | **P2** `gennetics`, `flavorProfile`, Spanish enum values |

**Recommended order:** Phase 0 → Phase 1 (security) → Phase 2 (bugs) → Phase 3 (contracts) → Phase 4 (performance) → Phase 5 (tooling). Data-model normalization is a separate, opt-in phase because it requires migrations and possibly a breaking API change.

---

## 3. P0 — Critical: cross-tenant relation injection

### SEC-01 · Users can attach another tenant's records

| | |
|---|---|
| **Severity** | **P0 / Critical** |
| **Effort** | M |
| **Evidence** | `src/plants/dto/create-plant.dto.ts:52-59, 80-83` · `src/plants/plants.service.ts:40-43` · `src/plants/repository/plants.repository.ts:97-115, 160-162` · `src/seeds/dto/create-seed.dto.ts:51-52, 122-123` · `src/seeds/seeds.service.ts:33-35` |
| **Problem** | Create/update DTOs accept `strainId`, `seedId`, and `harvestId` and pass them straight to Prisma `connect: { id }`. Nothing verifies those records belong to `userId` or are active. A user who knows another tenant's UUID can link their plant/seed to that tenant's strain, seed, or harvest. |
| **Impact** | Cross-tenant data disclosure and corrupted ownership graphs. This is the highest-risk finding in the repo. |
| **Proposed fix** | Add a small `OwnershipService` / repository helper: `assertOwned(model, id, userId)` querying `{ id, userId, active: true }`. Call it in `PlantsService.create/update` for `strainId`/`seedId`/`harvestId`, and in `SeedsService.create/update` for `strainId`. Return `NotFoundException` (not `Forbidden`) to avoid UUID enumeration. Add regression tests. |
| **Breaking?** | No, except invalid cross-tenant requests now correctly return 404. |
| **Test impact** | Add cases in `plants.service.spec.ts`, `seeds.service.spec.ts`; add repository helper spec. |

**Acceptance criteria**
- [x] A plant/seed cannot reference a `strainId`, `seedId`, or `harvestId` owned by another user.
- [x] Referencing a soft-deleted relation returns 404.
- [x] Regression tests cover all three relation types.

---

## 4. P1/P2 — Security, reliability, and data integrity

### SEC-02 · Harvest update is not user-scoped at the repository layer

| | |
|---|---|
| **Severity** | P1 |
| **Effort** | S |
| **Evidence** | `src/harvests/repository/harvests.repository.ts:119-137` (`where: { id, active: true }`) |
| **Problem** | `HarvestsService.update()` checks ownership first, but the repository `update` does not include `userId`. Any future caller that skips the service check gets cross-tenant write access. |
| **Fix** | Change signature to `update(userId, id, data)` and use `where: { id, userId, active: true }`. Update the interface and spec. |

### SEC-03 · Soft-delete collides with unique constraints

| | |
|---|---|
| **Severity** | P1 |
| **Effort** | M |
| **Evidence** | `prisma/schema.prisma:59` (`@@unique([userId, name])` on `Strain`) |
| **Problem** | Deleting a strain soft-deletes it, but the unique constraint still reserves the name. Re-creating the same strain name fails with Prisma `P2002`, surfacing as a 500. |
| **Fix** | **Implemented:** restore-on-create. Creating a strain whose name matches a soft-deleted row restores that row; an active duplicate returns `409 Conflict`. A partial unique index remains a possible later hardening step. Apply the same review to `code` fields if codes can be reused. |
| **Breaking?** | No; invalid duplicate creates now return `409` instead of `500`. |

### SEC-04 · Prisma errors leak as generic 500s

| | |
|---|---|
| **Severity** | P1 |
| **Effort** | M |
| **Evidence** | No global exception filter in `src/main.ts`; Prisma `P2002`, `P2025`, `P2003` are unhandled. |
| **Problem** | Unique violations, missing records, and FK violations return `500 Internal Server Error`, which is misleading and hard to debug. |
| **Fix** | Add `PrismaExceptionFilter` (`@Catch(Prisma.PrismaClientKnownRequestError)`): `P2002 → 409`, `P2025 → 404`, `P2003 → 400/409`. Register globally in `main.ts` (or as `APP_FILTER`). |

### SEC-05 · Auth guard hides infrastructure failures; inactive users return 500

| | |
|---|---|
| **Severity** | P1 |
| **Effort** | S |
| **Evidence** | `src/auth/guards/firebase-auth.guard.ts:40-42` catches every error as `UnauthorizedException`; `src/users/user.service.ts:19-21` throws a plain `Error('User disabled')`. |
| **Problem** | A database outage looks like an invalid token. A disabled user produces a 500 instead of 403. Both make production diagnosis harder. |
| **Fix** | In the guard, rethrow `UnauthorizedException` as-is and let other errors bubble (or wrap as `ServiceUnavailableException`). In `UserService`, throw `ForbiddenException('User disabled')`. |

### SEC-06 · Open CORS, no security headers, no rate limiting

| | |
|---|---|
| **Severity** | P1 |
| **Effort** | M |
| **Evidence** | `src/main.ts:12` (`app.enableCors()` with no options) |
| **Problem** | Any origin can call the API; there is no `helmet`, no throttling, and no request size policy. |
| **Fix** | Configure CORS from an env allowlist, add `helmet`, add `@nestjs/throttler` (global default + stricter auth limits), and document body-size limits. |

### SEC-07 · No environment validation / fail-fast

| | |
|---|---|
| **Severity** | P1 |
| **Effort** | M |
| **Evidence** | `src/main.ts:16-22` · `src/prisma/prisma.service.ts:12-14` · `.env.example` |
| **Problem** | Missing `DATABASE_URL`, Firebase keys, or Cloudinary keys fail at first request or at startup with opaque errors. |
| **Fix** | Add `@nestjs/config` with a Zod/Joi schema. Validate `DATABASE_URL`, `FIREBASE_*`, `CLOUDINARY_*`, `PORT`. Fail fast at boot. Inject config instead of reading `process.env` in providers. |

### SEC-08 · No UUID / input-bound validation on IDs and search

| | |
|---|---|
| **Severity** | P2 |
| **Effort** | S |
| **Evidence** | Controllers accept `@Param('id') id: string`; DTOs use `@IsString()` for `strainId`/`seedId`/`harvestId`; `search` has no `@MaxLength`. |
| **Problem** | Malformed IDs reach Prisma and become 500s; very long search strings are a minor DoS vector. |
| **Fix** | Add `ParseUUIDPipe` to route params, `@IsUUID()` on relation IDs, and `@MaxLength(100)` on `search`. |

---

## 5. P1/P2 — Correctness bugs

### BUG-01 · Plant creation can return 500 because `health` is optional in the DTO but required in the schema

| | |
|---|---|
| **Severity** | P1 |
| **Effort** | S |
| **Evidence** | `src/plants/dto/create-plant.dto.ts:37-39` (`@IsOptional() health`) vs `prisma/schema.prisma:157` (`health PlantHealth` required) |
| **Problem** | `POST /plants` without `health` passes validation, then Prisma rejects the required field. |
| **Fix** | Make `health` required, or default it (`GOOD`) in `toEntity`. Recommended: default `GOOD` for backwards compatibility, and document it. Add a test for the omitted case. |

### BUG-02 · Seed flavor is split across `flavor` and `flavorProfile`

| | |
|---|---|
| **Severity** | P1 |
| **Effort** | M |
| **Evidence** | `prisma/schema.prisma:73` (`flavor String`) and `:88` (`flavorProfile String?`) · `src/seeds/dto/seed.dto.ts:15,40` · `src/seeds/dto/seed-item.dto.ts:14,32` · `src/seeds/dto/seed-details.dto.ts:9,30,38` |
| **Problem** | `CreateSeedDTO` writes `flavor`. `SeedDTO` and `SeedItemDTO` read `flavorProfile` (always `null`), so create/list responses lose the flavor. `SeedDetailsDTO` reads `flavor` and also exposes it as `flavorProfile`. The same field has three behaviors. |
| **Fix** | Choose one canonical field. **Recommended:** keep `flavor` (matches the create DTO and recent commits), remove `flavorProfile` from DTOs, and migrate/drop the column. Update all seed DTOs and specs. |
| **Decision required** | See §11, Decision 1. |
| **Phase 2 status** | DTOs now expose only `flavor`. The legacy `flavorProfile` column was dropped in Phase 7. |

### BUG-03 · `PATCH /seeds/:id` cannot change `strainId` (and bypasses `toEntity`)

| | |
|---|---|
| **Severity** | P1 |
| **Effort** | S |
| **Evidence** | `src/seeds/seeds.service.ts:38-45` passes `UpdateSeedDTO` to `Prisma.SeedUpdateInput` · `src/seeds/dto/update-seed.dto.ts:4` inherits `strainId` · `src/seeds/repository/seeds.repository.ts:104-117` |
| **Problem** | Prisma expects `strain: { connect: { id } }`, not `strainId`. Sending `strainId` produces an “Unknown argument” error → 500. The DTO's `toEntity` is also ignored, so date/code mapping is skipped. |
| **Fix** | Add `UpdateSeedDTO.toUpdateEntity()` or map in the repository: `strain: strainId ? { connect: { id: strainId } } : undefined`. Remove `strainId` from the raw Prisma payload. Add a test. |

### BUG-04 · Strain creation silently drops `effects`, `terpenes`, and `medicalUses`

| | |
|---|---|
| **Severity** | P1 |
| **Effort** | S |
| **Evidence** | `src/strains/dto/create-strain.dto.ts:59-69` declares the fields; `:71-90` `toEntity` omits them. |
| **Problem** | Clients can send the fields, validation accepts them, and the values are discarded without warning. |
| **Fix** | Add the three fields to `toEntity` and cover them in `strains.service.spec.ts`. |

### BUG-05 · Seeds and Strains throw generic `Error` (→ 500) and skip existence checks on delete

| | |
|---|---|
| **Severity** | P1 |
| **Effort** | S |
| **Evidence** | `src/seeds/seeds.service.ts:27-29, 47-49` · `src/strains/strains.service.ts:36-39, 58-60, 62-66` |
| **Problem** | Missing seeds/strains return 500 instead of 404. `softDelete` on a missing/inactive record triggers Prisma `P2025` → 500. Plants and Harvests already do this correctly. |
| **Fix** | Use `NotFoundException`; add `getSeed`/`getStrain` checks before `softDelete`. Update `seeds.service.spec.ts` and `strains.service.spec.ts` (their delete tests currently do not mock `findOne`). |

### BUG-06 · Growth-log requests with a missing detail payload return 500

| | |
|---|---|
| **Severity** | P1 |
| **Effort** | M |
| **Evidence** | `src/plants/dto/create-plant-growth.dto.ts:160-204` (`@ValidateNested()` + `@ValidateIf()` do not require the property) · `src/plants/dto/nutrient-growth-log.dto.ts:31-35` spreads `undefined` · `src/plants/dto/plant-growth-log.dto.factory.ts:42-43` throws a generic `Error`. |
| **Problem** | `POST /plants/:id/growth-logs` with `type: "NUTRIENTS"` but no `nutrientLog` passes validation, then Prisma rejects required fields → 500. Unknown types also return 500. |
| **Fix** | Require the matching payload with `@IsDefined()` / `@ValidateIf(... && !dto.nutrientLog)` + `@IsNotEmptyObject()`. Throw `BadRequestException` from the factory. Add tests for every log type. |

### BUG-07 · Stale test suite and formatting baseline

| | |
|---|---|
| **Severity** | P1 |
| **Effort** | M |
| **Evidence** | `src/strains/strains.service.spec.ts:34-36` uses removed `Plant` fields `image`, `age`, `currentWeek` · `.prettierrc:4` (`semi: false`) while many files use semicolons (e.g. `src/media/media.controller.ts:1`) · `src/strains/strains.service.ts:12` unused `console.log` import |
| **Problem** | Type-checking the test project will fail on the stale `Plant` object. `npm run lint` will report Prettier errors across the codebase and at least one unused import. CI would be red before any refactor. |
| **Fix** | Phase 0: `npm install`, run `npm run format`, `npm run lint`, `npm run test`, and record the baseline. Remove stale fields, fix the unused import, and add a lint/test script to CI. |
| **Note** | Formatting touches many files; do it as a standalone commit so behavior diffs stay reviewable. |

### BUG-08 · Prisma pool is never closed

| | |
|---|---|
| **Severity** | P1 |
| **Effort** | S |
| **Evidence** | `src/prisma/prisma.service.ts:12-27` creates a `pg.Pool`, calls `$disconnect()`, but never `pool.end()`. |
| **Problem** | In tests, serverless, or repeated bootstrap, PostgreSQL connections can leak. `$disconnect` does not necessarily close the underlying `pg` pool. |
| **Fix** | Store the pool in a private field and call `await this.pool.end()` in `onModuleDestroy`. Also call `app.enableShutdownHooks()` in `main.ts`. |

### BUG-09 · Cloudinary upload URL uses an undocumented env var

| | |
|---|---|
| **Severity** | P1 |
| **Effort** | S |
| **Evidence** | `src/media/provider/cloudinary.provider.ts:35` reads `CLOUDINARY_IMAGE_URL`; `.env.example:21` documents `CLOUDINARY_HOST_URL`. |
| **Problem** | `uploadUrl` is `undefined` in any environment configured from `.env.example`. |
| **Fix** | Pick one name (recommended `CLOUDINARY_UPLOAD_URL`), update the provider and `.env.example`, and validate it at boot. |

### BUG-10 · `Strain.gennetics` is a typo duplicate of `genetics`

| | |
|---|---|
| **Severity** | P1 |
| **Effort** | S |
| **Evidence** | `prisma/schema.prisma:34` (`genetics String`) and `:47` (`gennetics String?`) · specs populate `gennetics` |
| **Problem** | Two near-identical columns; clients cannot tell which is authoritative. `CreateStrainDTO` only writes `genetics`, so `gennetics` is dead data. |
| **Fix** | Drop `gennetics` (recommended) or migrate its data into `genetics` first. Update specs. |
| **Phase 2 status** | No application code depends on `gennetics`. The legacy column was dropped in Phase 7; use `Strain.genetics`. |

### BUG-11 · Strain details report `totalHarvests: 0` and the wrong `dateAdded`

| | |
|---|---|
| **Severity** | P1 |
| **Effort** | S |
| **Evidence** | `src/strains/repository/strains.repository.ts:103-121` never includes `harvests` · `src/strains/dto/strain-details.dto.ts:29` uses `createdAt` · `:31` reads `entity.harvests?.length` |
| **Problem** | `totalHarvests` is always `0`; `dateAdded` is the row creation time, not the domain date. |
| **Fix** | Use `entity.dateAdded.toISOString()`. For harvests, include `plants: { include: { harvest: true } }` and count distinct harvests (Strain has no direct Harvest relation). Add a test with two plants sharing one harvest. |

### BUG-12 · Harvest list omits `endDate`

| | |
|---|---|
| **Severity** | P2 |
| **Effort** | S |
| **Evidence** | `src/harvests/dto/harvest.dto.ts:17-31` |
| **Problem** | `HarvestDetailsDTO` returns `endDate`; the list DTO does not, even though the field exists. Clients must fetch each harvest to get it. |
| **Fix** | Map `endDate: entity.endDate?.toISOString()`. |

### BUG-13 · Seed create response shape differs from list/details

| | |
|---|---|
| **Severity** | P2 |
| **Effort** | M |
| **Evidence** | `src/seeds/dto/seed.dto.ts` vs `seed-item.dto.ts` vs `seed-details.dto.ts` |
| **Problem** | Create returns `SeedDTO` (no `harvestYear`, `strainId`, `strainName`, `flavor`); list returns `SeedItemDTO`; details returns `SeedDetailsDTO` with duplicate `strain`/`strainName` and both `flavor`/`flavorProfile`. |
| **Fix** | Define one canonical seed representation: `SeedItemDTO` for lists, `SeedDetailsDTO` for details, and make create return `SeedDetailsDTO` (or a documented `SeedDTO` that shares the same field names). Remove duplicate fields. |

---

## 6. P2 — Contract, consistency, and maintainability

### IMP-01 · Repository interfaces are stale and do not match implementations

| | |
|---|---|
| **Severity** | P2 |
| **Effort** | M |
| **Evidence** | `src/seeds/interface/seeds-repository.interface.ts:8` says `Seed[]`; implementation returns `SeedWithStrain[]`. `src/strains/interface/strains-repository.interface.ts:8` says `Strain[]`; implementation returns `StrainWithPlantsHarvests[]`. `src/strains/interface/strains-repository.interface.ts:11` says `data: Strain`; implementation takes `Prisma.StrainUpdateInput`. `src/harvests/interface/harvests-repository.interface.ts:9,13` has similar drift. |
| **Problem** | The interfaces no longer describe the contracts. Method-parameter bivariance hides the mismatch, so TypeScript does not protect callers. |
| **Fix** | Align every interface with its implementation, add the missing `findByIdWithStrain` / `findByIdWithPlants` methods, and enable `@typescript-eslint/no-misused-promises` / stricter checks where practical. |

### IMP-02 · Response DTOs are inconsistent about dates and raw entities

| | |
|---|---|
| **Severity** | P2 |
| **Effort** | M |
| **Evidence** | `PlantDTO` returns ISO strings; `SeedDTO`/`SeedDetailsDTO` return `Date` objects; `HarvestDetailsDTO.timeline` and `PlantDetailsDTO.growthLogs` return raw Prisma entities. |
| **Problem** | JSON serialization happens to work, but the response contract is implicit and the DTO types lie (`growthLogs: PlantGrowthLog[]` actually contains nested detail logs). |
| **Fix** | Standardize on ISO strings in DTOs, add `HarvestTimelineDTO` and `PlantGrowthLogDTO` mappers, and type nested logs correctly. |

### IMP-03 · Swagger is mounted but effectively undocumented

| | |
|---|---|
| **Severity** | P2 |
| **Effort** | M |
| **Evidence** | `src/main.ts:24-38` mounts Swagger; controllers have no `@ApiTags`/`@ApiOperation`; DTOs have no `@ApiProperty`; `nest-cli.json` does not enable the Swagger CLI plugin. |
| **Problem** | `/swagger-ui` shows routes with empty or incomplete schemas. |
| **Fix** | Enable the `@nestjs/swagger` CLI plugin in `nest-cli.json`, add `@ApiTags` and auth/response decorators, and verify the generated `openapi.json`. |

### IMP-04 · Pagination metadata is minimal

| | |
|---|---|
| **Severity** | P3 |
| **Effort** | S |
| **Evidence** | `src/common/dto/pagination.dto.ts` |
| **Problem** | Only `page`, `limit`, `total`; no `totalPages`, `hasNext`, `hasPrevious`. |
| **Fix** | Add derived fields in `PaginationDTO.mapper`. |

### IMP-05 · No global response/error envelope or logging

| | |
|---|---|
| **Severity** | P2 |
| **Effort** | M |
| **Problem** | Errors have different shapes; there is no request ID, structured log, or latency metric. |
| **Fix** | Add a global exception filter (see SEC-04), a logging interceptor with a correlation ID, and a consistent error body. |

### IMP-06 · Soft-delete cascade policy is undefined

| | |
|---|---|
| **Severity** | P2 |
| **Effort** | M |
| **Evidence** | `Harvest` soft delete does not touch `Plant` or `PlantGrowthLog`; `Strain` soft delete does not touch `Seed`/`Plant`; `Seed` soft delete does not touch `Plant`. Plant details still resolve even if the parent harvest is inactive. |
| **Problem** | Orphaned active records remain reachable through other endpoints, and reporting counts drift. |
| **Fix** | Define and implement a policy: cascade soft delete, block delete when children exist, or filter child reads by parent `active`. Add tests. |

### IMP-07 · `HarvestType` enum values are Spanish while the rest of the domain is English

| | |
|---|---|
| **Severity** | P2 |
| **Effort** | M (migration) |
| **Evidence** | `prisma/schema.prisma:368-371` (`FOTO_PERIODICA`, `AUTOMATICA`) |
| **Problem** | Inconsistent API vocabulary; clients must special-case two values. |
| **Fix** | Rename to `PHOTOPERIOD` / `AUTOFLOWER` with a data migration, or document the exception. |
| **Decision required** | See §11, Decision 3. |
| **Phase 6 status** | Renamed in place with `ALTER TYPE ... RENAME VALUE`; DTOs, seed data, and tests use the new values. |

### IMP-08 · Numeric fields stored as strings

| | |
|---|---|
| **Severity** | P2 |
| **Effort** | L |
| **Evidence** | `Strain.thc`/`cbd` (`schema.prisma:35-36`), `Seed.harvestYear` (`:72`), `Harvest.totalYield` (`:119`), `Plant.ph`/`ec`/`temperature`/`humidity` (`:166-173`), `Plant.wetWeight`/`dryWeight` (`:163-164`) |
| **Problem** | Sorting, ranges, aggregation, and validation are unreliable; clients send arbitrary strings. |
| **Fix** | Introduce numeric/decimal columns with a backfill migration and a compatibility period. This is a larger data-model change; keep it in the opt-in phase. |
| **Decision required** | See §11, Decision 5. |
| **Phase 6 status** | Breaking numeric fields implemented: `Strain.thc`/`cbd`, `Seed.harvestYear`, `Harvest.totalYield`, and the plant environment/weight fields. The migration parses legacy strings, converts `kg` to grams, and stores unparseable values as `NULL`. Unit conventions are documented in `docs/PHASE_6_RESULTS.md`. |

### IMP-09 · `CreateHarvestDTO` invents `totalYield` and timestamps

| | |
|---|---|
| **Severity** | P3 |
| **Effort** | S |
| **Evidence** | `src/harvests/dto/create-harvest.dto.ts:93-96` sets `createdAt`, `updatedAt`, `active`, and `totalYield: this.totalYield ?? '0 Kg'`. |
| **Problem** | Prisma already manages timestamps/defaults; `'0 Kg'` is a magic string that complicates numeric handling. |
| **Fix** | Let Prisma set timestamps and `active`; default `totalYield` to `null` (or `'0'` only if the field stays a string). |

### IMP-10 · `CreateStrainDTO.dateAdded` is typed `Date` but validated as a string

| | |
|---|---|
| **Severity** | P3 |
| **Effort** | S |
| **Evidence** | `src/strains/dto/create-strain.dto.ts:28-29` |
| **Problem** | Misleading type; `new Date(this.dateAdded)` happens to work at runtime. |
| **Fix** | Type it `string` (matching `@IsDateString`) or add `@Type(() => Date)`. |

### IMP-11 · Duplicate log DTO classes and `any` repository contracts

| | |
|---|---|
| **Severity** | P3 |
| **Effort** | S |
| **Evidence** | `src/plants/dto/create-plant-growth.dto.ts:23-142` duplicates the shapes in `measurement-growth-log.dto.ts` etc.; `src/plants/interface/plants-growth-log-repository.interface.ts:4` returns `Promise<any>`; `src/harvests/interface/harvests-timeline-repository.interface.ts:4` returns `Promise<any>`. |
| **Problem** | Two sources of truth for log payloads; `any` removes type safety. |
| **Fix** | Reuse the domain DTO classes or derive the validation DTOs from them; return concrete `PlantGrowthLog` / `HarvestTimeline` types. |

### IMP-12 · Dead code and redundant wiring

| | |
|---|---|
| **Severity** | P3 |
| **Effort** | S |
| **Evidence** | `src/strains/strains.service.ts:12` unused `log` import; `src/auth/guards/firebase-auth.guard.ts:38` double semicolon; `PrismaModule` is global but imported by every feature module. |
| **Problem** | Lint noise and confusion. |
| **Fix** | Remove the unused import, fix the semicolon, and decide whether to keep explicit `PrismaModule` imports (harmless but redundant). |

---

## 7. P2 — Performance risks

### PERF-01 · Plant list/create/update fetch growth logs that the response never uses

| | |
|---|---|
| **Severity** | P2 |
| **Effort** | S |
| **Evidence** | `src/plants/repository/plants.repository.ts:58-82` (list includes `growthLogs` + 5 detail relations), `:97-115` (create), `:117-178` (update) · `PlantDTO` ignores `growthLogs`. |
| **Problem** | Every plant list row joins the entire log history and all five detail tables, then discards it. Payload and DB cost grow with plant age. |
| **Fix** | Remove `growthLogs` from list/create/update includes; keep it only in `findByIdWithAllLogs`. If counts are needed, use a filtered `_count`. |

### PERF-02 · Harvest list fetches timelines it never returns

| | |
|---|---|
| **Severity** | P2 |
| **Effort** | S |
| **Evidence** | `src/harvests/repository/harvests.repository.ts:43-65` includes `timeline`; `HarvestDTO` does not include timeline. |
| **Problem** | Unnecessary join and payload for every harvest in the list. |
| **Fix** | Drop `timeline` from `findAll`; keep it in `findByIdWithPlantsStrainsTimeline` and `create`/`update` where details need it. |

### PERF-03 · Strain list loads every plant to count active ones

| | |
|---|---|
| **Severity** | P2 |
| **Effort** | S |
| **Evidence** | `src/strains/repository/strains.repository.ts:39-54` includes all active plants; `StrainItemDTO` only uses the count. |
| **Problem** | Memory and query cost scale with plant count. |
| **Fix** | Use Prisma `_count: { select: { plants: { where: { active: true } } } }` or a grouped count query. |

### PERF-04 · Nested collections are unbounded

| | |
|---|---|
| **Severity** | P2 |
| **Effort** | M |
| **Evidence** | Plant details return all growth logs; harvest details return all plants and timeline events. |
| **Problem** | A long-running grow can return thousands of rows in one response. |
| **Fix** | Add pagination or date-range filters for growth logs/timeline, or cap the default detail payload and expose sub-resource endpoints. |

### PERF-05 · User upsert on every authenticated request

| | |
|---|---|
| **Severity** | P2 |
| **Effort** | S |
| **Evidence** | `src/auth/guards/firebase-auth.guard.ts:54-58` calls `resolveFromExternalIdentity` → `upsert` for every request. |
| **Problem** | A write (or at least an upsert round-trip) per request adds latency and DB load. |
| **Fix** | Read by `externalId` first; update only when email/name changed. Optionally cache the local user id per token for a short TTL. |

### PERF-06 · Heavy existence checks on update/delete/timeline

| | |
|---|---|
| **Severity** | P3 |
| **Effort** | S |
| **Evidence** | `src/harvests/harvests.service.ts:53-61, 63-66, 68-75` call `getHarvest` (which loads plants + strain + timeline) just to check existence. |
| **Problem** | Double heavy query on every update/delete/timeline insert. |
| **Fix** | Use `harvestsRepository.findOne(userId, id)` for existence checks. |

### PERF-07 · Connection pool and indexes

| | |
|---|---|
| **Severity** | P3 |
| **Effort** | S |
| **Evidence** | `src/prisma/prisma.service.ts:12-14` uses default `pg` pool settings; schema has redundant `@@index([id])` entries on primary keys. |
| **Problem** | Default pool may be too small for production; redundant indexes cost writes. |
| **Fix** | Make pool size configurable; remove `@@index([id])` where `id` is the primary key. Review indexes after query changes. |

---

## 8. P1/P2 — Tooling, operations, documentation

| ID | Severity | Finding | Fix | Effort |
|---|---|---|---|---|
| TOOL-01 | P1 | `node_modules` absent; no captured lint/test baseline (see BUG-07). | Install, format, lint, test; record failures in Phase 0. | S |
| TOOL-02 | P1 | No CI pipeline. | Add GitHub Actions: install → lint → test → build; optional Postgres service for e2e. | M |
| TOOL-03 | P2 | No Prisma npm scripts. | Add `prisma:generate`, `prisma:migrate:dev`, `prisma:migrate:deploy`, `prisma:studio`, `db:seed`. | S |
| TOOL-04 | P2 | No Docker/compose for local Postgres. | Add `docker-compose.yml` with Postgres; document in README. | S |
| TOOL-05 | P2 | E2E requires a live DB and Firebase env; no test setup. | Add a test module that mocks Prisma/Firebase, or a dedicated test DB + `.env.test`. | M |
| TOOL-06 | P2 | `README.md` is Nest boilerplate. | Replace with project overview, setup, env, migrations, scripts, and links to `docs/`. | S |
| TOOL-07 | P2 | No health/readiness endpoint. | Add `GET /health` (DB ping) using `@nestjs/terminus` or a simple check. | S |
| TOOL-08 | P3 | No `.nvmrc` / `engines`; `package.json` metadata empty. | Add Node version pin and fill description/author. | S |
| TOOL-09 | P3 | Migration `20260810211230` adds a required `harvestId` without a default; it only works on an empty table. | Document the constraint; for future migrations, use a nullable column → backfill → enforce. | S |

---

## 9. Proposed execution plan

### Phase 0 — Baseline & safety net (no behavior change)

**Goal:** know what is broken before touching behavior.

1. `npm install`.
2. `npm run format` (standalone commit).
3. `npm run lint`; fix only auto-fixable/unused-import issues.
4. `npm run test`; fix stale test fixtures (BUG-07).
5. `npm run build`; record result.
6. Add CI skeleton (TOOL-02) so later phases stay green.

**Exit criteria:** lint, unit tests, and build pass; baseline documented in the PR description.
**Estimate:** 0.5 day.

---

### Phase 1 — Security & data integrity — ✅ implemented and verified

**Items:** SEC-01, SEC-02, SEC-03, SEC-04, SEC-05, SEC-06, SEC-07, SEC-08.
**Goal:** close the cross-tenant hole and stop leaking infrastructure errors.
**Results:** `docs/PHASE_1_RESULTS.md`.

1. Add ownership helper + apply to plant/seed create/update (SEC-01).
2. Scope harvest update by `userId` (SEC-02).
3. Implement restore-on-create for soft-deleted strain names (SEC-03).
4. Add Prisma exception filter (SEC-04).
5. Fix auth guard / inactive user errors (SEC-05).
6. Harden bootstrap: CORS allowlist, helmet, throttler, env schema (SEC-06, SEC-07).
7. Add UUID/length validation (SEC-08).
8. Add regression tests for every security case.

**Exit criteria met:** 26/26 suites and 139/139 tests pass; Prisma errors map to 4xx; boot fails fast on missing env; lint and build pass.
**Estimate:** 1–1.5 days.

---

### Phase 2 — Correctness hotfixes — ✅ implemented and verified

**Items:** BUG-01 … BUG-13.
**Goal:** make every documented endpoint behave predictably for valid and invalid input.
**Results:** `docs/PHASE_2_RESULTS.md`.

Suggested order (dependency-aware):

1. BUG-01 plant health.
2. BUG-03 seed update mapping (depends on SEC-01 ownership helper).
3. BUG-04 strain fields.
4. BUG-05 not-found/delete checks.
5. BUG-06 growth-log payload validation + factory exception.
6. BUG-02 flavor consolidation (decision required).
7. BUG-08 pool close + shutdown hooks.
8. BUG-09 Cloudinary env name.
9. BUG-10 gennetics code audit (column dropped in Phase 7).
10. BUG-11 strain details.
11. BUG-12 harvest endDate.
12. BUG-13 seed response shape.

**Exit criteria met:** new regression tests cover each bug; validation-level mistakes now return 4xx. 29/29 suites and 155/155 tests pass; lint and build pass. The destructive column drops for `flavorProfile` and `gennetics` were completed in Phase 7.
**Estimate:** 1.5–2 days.

---

### Phase 3 — Contracts & consistency

**Items:** IMP-01, IMP-02, IMP-03, IMP-05, IMP-06, IMP-09, IMP-10, IMP-11, IMP-12.
**Goal:** make the codebase self-consistent before performance work.

1. Align repository interfaces (IMP-01).
2. Standardize DTO date/nested-entity mapping (IMP-02).
3. Enable Swagger CLI plugin + annotations (IMP-03).
4. Add logging interceptor + error envelope (IMP-05).
5. Define and implement soft-delete cascade policy (IMP-06).
6. Clean up harvest defaults, strain date type, duplicate log DTOs, dead code (IMP-09 … IMP-12).

**Exit criteria met:** repository interfaces match implementations; the Swagger CLI plugin and controller annotations are enabled; nested timeline/growth-log DTOs are typed; seed DTO dates are ISO strings; the blocking soft-delete policy is tested. 33/33 suites and 175/175 tests pass; lint and build pass. IMP-04 is addressed in Phase 8; IMP-07 and IMP-08 were completed in Phase 6.
**Estimate:** 1.5–2 days.

---

### Phase 4 — Performance — ✅ implemented and verified

**Items:** PERF-01 … PERF-07.
**Goal:** remove wasted joins and bound payloads.

1. Trim plant includes (PERF-01).
2. Trim harvest list includes (PERF-02).
3. Replace strain plant include with `_count` (PERF-03).
4. Add pagination/date filters for nested collections (PERF-04).
5. Reduce per-request user upsert (PERF-05).
6. Lightweight existence checks (PERF-06).
7. Pool config + index cleanup (PERF-07).

**Exit criteria met:** list endpoints no longer fetch unused relations; nested
detail collections are bounded with pagination/date filters; steady-state auth
no longer upserts; before/after query counts are documented in
`docs/PHASE_4_RESULTS.md`. 33/33 suites and 190/190 tests pass; lint and build
pass. **Results:** `docs/PHASE_4_RESULTS.md`.
**Estimate:** 1 day.

---

### Phase 5 — Tooling, docs, operations

**Items:** TOOL-01 … TOOL-09.
**Goal:** make the project easy to run, test, and deploy.
**Status:** completed and verified — see `docs/PHASE_5_RESULTS.md`.

1. CI pipeline (TOOL-02).
2. Prisma scripts (TOOL-03).
3. Docker Compose for Postgres (TOOL-04).
4. E2E strategy (TOOL-05).
5. Replace README and link `docs/PROJECT_MAP.md` (TOOL-06).
6. Health endpoint (TOOL-07).
7. Node pin/metadata (TOOL-08).
8. Migration note (TOOL-09).

**Exit criteria:** a new contributor can clone, configure, migrate, test, and run from the README.
**Estimate:** 1 day.

---

### Phase 6 (opt-in) — Data-model normalization — ✅ implemented and verified

**Items:** IMP-07, IMP-08, plus any remaining schema debt.
**Why separate:** requires migrations, backfills, and likely a breaking API change.
**Status:** completed, committed, and applied; see `docs/PHASE_6_RESULTS.md`.

- Rename `HarvestType` values to `PHOTOPERIOD` / `AUTOFLOWER` (IMP-07).
- Convert the listed string numeric fields to numeric/decimal (IMP-08).
- Keep `Plant.harvestId` required and keep `Strain` → `Harvest` derived through plants.
- Replace the seed placeholder with idempotent, realistic demo fixtures.
- Keep breaking changes under `/api/v1` and document the new units.

**Verification:** 33/33 unit suites (192 tests), 1/1 E2E suite (5 tests), lint,
TypeScript, Prisma validation/generation, and build pass. The migration was
applied to Neon `sprout-trace-prd` on 2026-11-20.

**Estimate:** 2–3 days. Do only after Phases 1–5 are stable.

---

### Phase 7 — Traceability model — ✅ implemented, applied, and verified

**Status:** completed, committed, and applied; see
`docs/PHASE_7_RESULTS.md`.
**Scope:** seed provenance for plants, harvest as a collection of plants, plant
propagation and clone lineage, derived germination, harvest-scoped growth logs,
computed harvest yield, remaining numeric normalization, and removal of legacy
columns.

**Verification:** 33/33 unit suites (203 tests), 1/1 E2E suite (5 tests), lint,
TypeScript, Prisma validation/generation, and build pass. The migration and all
26 check constraints are applied and validated on Neon `sprout-trace-prd`.

---

### Phase 8 — Operational truth and contract polish — ✅ implemented and verified

**Status:** completed and verified; see `docs/PHASE_8_RESULTS.md`.
**Scope:** documentation cleanup, migration/constraint runbook, IMP-04
pagination metadata, and small operational corrections. No schema changes or new
product features.

**Verification:** 34/34 unit suites (210 tests), 1/1 E2E suite (5 tests), lint,
TypeScript, Prisma validation, build, and `prisma migrate status` pass. The
constraint script reports zero unvalidated public check constraints.

---

### Phase 9 — Plant propagation-type filter — ✅ implemented and verified

**Status:** completed and verified; see `docs/PHASE_9_RESULTS.md`.
**Scope:** add an optional `propagationType` filter to `GET /plants` so the
frontend can finish WP-74 (provenance filters and badges). One DTO property, one
repository `where` predicate, and tests. No schema change, no migration, no
seeding, and no provider change.

**Why:** `Plant.propagationType` and its response field already exist, but
`PlantFiltersDTO` did not accept the parameter, so `GET /plants?propagationType=`
was silently ignored.

**Verification:** 35/35 unit suites (216 tests), 1/1 E2E suite (7 tests), lint,
TypeScript, Prisma validation, and build pass. No migration was required.

---

### Phase 10 — Persisted image public IDs and Cloudinary cleanup — ✅ implemented and verified

**Status:** completed and verified; see `docs/PHASE_10_RESULTS.md`.
**Scope:** persist `Plant.imagePublicId`, sign uploads into per-user folders
(`<folder>/{userId}`), and delete replaced or soft-deleted Cloudinary assets.
Additive migration only; no seeding and no provider switch.

**Why:** plant create/update accepted `imageUrl` only, and `whitelist: true`
stripped `imagePublicId`, so the API could not delete or replace an asset. The
frontend already sends and reads the field.

**Verification:** 35/35 unit suites (227 tests), 1/1 E2E suite (12 tests), lint,
TypeScript, Prisma validation, build, and `prisma migrate status` pass. The
additive migration is applied (13 total); no seed was run.

---

### Phase 11 — User profile and settings API — ✅ implemented and verified

**Status:** completed and verified; see `docs/PHASE_11_RESULTS.md`.
**Scope:** backend half of frontend WP-63. Added a 1:1 `UserSettings` model and
`GET /users/me`, `PATCH /users/me`, `PATCH /users/me/settings`. Changed the auth
guard so a user-edited name is not overwritten on the next request. Additive
migration only; no password or email mutation endpoints.

**Why:** the settings page was a shell because the API had no profile or
preference endpoints. Firebase owns email and password. The guard re-synced
`name` on every request, so the profile endpoint needed the
seed-only-when-missing change before it could persist a name.

**Verification:** 38/38 unit suites (270 tests), 1/1 E2E suite (18 tests), lint,
TypeScript, Prisma validation, build, and `prisma migrate status` pass. The
additive migration is applied (14 total); no seed was run.

---

### Phase 12 — Account deletion — ✅ implemented and verified

**Status:** completed and verified; see `docs/PHASE_12_RESULTS.md`.
**Scope:** added `DELETE /users/me` for the settings page. Soft-deletes and
anonymizes the account, deletes the settings row, cleans up the user's Cloudinary
assets best-effort, and deletes the Firebase identity with the Admin SDK.
Additive `User.deletedAt` migration only; no password or email endpoints and no
seeding.

**Why:** the settings page had no deletion path and the API had no user-delete
endpoint. The original WP-63 note mentioned account deletion, but it was scoped
out of frontend Phase 6 because the backend could not support it.

**Key decisions:** soft delete (D1), anonymize `email`/`name`/`telephone` (D3),
require `auth_time` ≤ 5 minutes (D4), and delete Firebase after the database
commit (D5). A hard-delete retention job is out of scope.

**Verification:** 38/38 unit suites (281 tests), 1/1 E2E suite (23 tests), lint,
TypeScript, Prisma validation, build, and `prisma migrate status` pass. The
additive migration is applied (15 total); no seed was run.

---

### Phase 13 — API follow-ups and contract gaps — 🚧 in progress

**Status:** approved and staged; see `docs/PHASE_13_PLAN.md`.
**Progress:** 13A contract completeness and 13B read/batch endpoints are
implemented. 13C (integration suite, CI trigger, dependency upgrades) is pending.
**Scope:** complete the remaining response shapes, add the dashboard summary and
detail sub-resources, add batch soft-delete endpoints, add an opt-in integration
suite, upgrade dependencies, and fix the CI branch trigger. Additive routes and
response fields only; no destructive migration and no seeding.

**Why:** the frontend contract still lists workarounds for mother-plant fields,
seed `dateAdded`, unbounded harvest plants, the missing dashboard summary, detail
refetches, and sequential batch deletes. Phase 8 also deferred live integration
coverage and dependency upgrades.

**Out of scope:** `/api/v2`, Firebase-owned account fields, demo seeding,
production backfill, and hard-delete retention/restore (Phase 14).

**Exit criteria:** every Phase 13 work item in `docs/PHASE_13_PLAN.md` is
implemented and verified; the frontend follow-ups can remove their fallbacks.

---

## 10. Test strategy

| Layer | What to add |
|---|---|
| Unit | Ownership helper, seed update mapping, strain mapping, growth-log validation for all 5 types, soft-delete checks, exception filter. |
| Controller | Invalid UUIDs, missing payloads, cross-tenant IDs → 4xx. |
| Repository | `where` clauses include `userId` + `active`; includes are minimal. |
| E2E | Mocked Prisma/Firebase smoke suite implemented in Phase 5; a disposable Postgres integration suite remains an option for deeper coverage. |
| Regression | One test per BUG/SEC item, named after the ID for traceability. |

**Coverage target:** raise the global threshold incrementally (e.g. 60% → 70%) rather than blocking on 100%.

---

## 11. Decisions and outcomes

| # | Decision | Options | Recommendation |
|---|---|---|---|
| 1 | Canonical seed flavor field | `flavor` vs `flavorProfile` | **Keep `flavor`** (Phase 2 DTOs now use only `flavor`); `flavorProfile` was dropped in Phase 7. |
| 2 | `Strain.gennetics` | Drop vs rename/merge | **Drop** after confirming no production data uses it; the column was dropped in Phase 7. Use `Strain.genetics`. |
| 3 | `HarvestType` values | Keep Spanish vs rename to `PHOTOPERIOD`/`AUTOFLOWER` | **Renamed in Phase 6** with an in-place data migration. |
| 4 | Cross-tenant checks | Service helper vs repository enforcement | **Service helper + repository `userId` scoping** (defense in depth). |
| 5 | Numeric normalization | Now vs later | **Implemented in Phase 6** as breaking numeric fields under `/api/v1`; unit conventions are documented. |
| 6 | Soft-delete uniqueness | Partial unique index vs restore-on-create | **Restore-on-create implemented in Phase 1** to avoid an untested migration; a partial unique index can still be added later. |
| 7 | RBAC / roles | Add now vs defer | **Defer**; roles are currently read from Firebase but not persisted. Add only if admin workflows are planned. |
| 8 | Breaking API changes | Allow vs avoid | **Allowed in Phase 6 under `/api/v1`**; no `/api/v2` was added. |
| 9 | E2E database | Mocked Prisma vs disposable Postgres | **Mocked Prisma/Firebase in CI** for Phase 5; add a disposable Postgres integration suite when deeper coverage is needed. |
| 10 | `Plant.harvestId` requiredness | Keep required vs make optional | **Keep required** in Phase 6; growth logs also require a harvest, so making it optional needs a broader behavioral change. |
| 11 | `Strain` → `Harvest` relation | Direct relation vs derived through plants | **Keep derived through `Plant`**; a harvest can contain multiple strains. |

---

## 12. Risks of doing the work

| Risk | Mitigation |
|---|---|
| Formatting commit creates a huge diff | Do it alone in Phase 0; no logic changes in that commit. |
| Ownership checks reject previously “working” bad data | Audit existing rows for cross-tenant FKs before enforcing; run a read-only query first. |
| Partial unique index fails if duplicate active rows exist | Deduplicate/soft-delete before creating the index. |
| Enum/column migrations lock tables | Use expand/contract migrations; backfill in batches. |
| Swagger annotations change the generated contract | Snapshot `openapi.json` before/after. |
| Performance changes alter response shapes | Keep DTO shapes identical; only remove unused includes. |
| Test rewrites hide regressions | Add regression tests before refactoring each bug (red → green). |

**Rollback:** every phase is a separate PR/commit series; migrations are additive where possible. Phase 6 changes column types and drops `NOT NULL`, and Phase 7 drops legacy columns and adds constraints. Take a backup before applying either migration and use a tested reverse migration if needed.

---

## 13. What I will not touch without explicit approval

- Product behavior or new features.
- Auth provider (Firebase) or database provider (PostgreSQL).
- The public route set or API version prefix.
- `HarvestType` enum values, numeric column types, or `Plant.harvestId` requiredness outside the approved Phase 6 scope.
- RBAC/roles.
- Any production data migration or backfill, including applying the Phase 6 or Phase 7 migrations to a production database.

---

## 14. Approval

> Phases 0–12 were approved and completed. Phase 9 results are in
> `docs/PHASE_9_RESULTS.md`; Phase 10 results are in
> `docs/PHASE_10_RESULTS.md`; Phase 11 results are in
> `docs/PHASE_11_RESULTS.md`; Phase 12 results are in
> `docs/PHASE_12_RESULTS.md`. Any later phase requires a written plan and
> explicit approval.

---

## 15. Phase 8 commit sequence (completed)

1. **docs:** aligned phase results, `PROJECT_MAP.md`, `README.md`, and the
   project skill with the applied migrations and validated constraints.
2. **feat(common):** added pagination metadata (`totalPages`, `hasNext`,
   `hasPrevious`) and tests.
3. **chore(ops):** added the migration/constraint runbook and
   `prisma:validate-constraints` script.
4. **docs:** added `docs/PHASE_8_RESULTS.md` with the final verification counts
   and seed decision.

---

## 16. Phase 9 commit sequence (completed)

1. **feat(plants):** added the optional `propagationType` list filter with DTO,
   repository, and test coverage.
2. **docs:** added the Phase 9 plan and results and updated the project map and
   work plan.

---

## 17. Phase 10 commit sequence (completed)

1. **feat(media):** scoped upload signatures per user and added asset deletion.
2. **feat(plants):** persisted image public IDs, added the additive migration,
   and cleaned up replaced or soft-deleted Cloudinary assets.
3. **docs:** added the Phase 10 results, updated the project map and operations
   runbook, and revised the Phase 11 plan.

---

## 18. Phase 11 commit sequence (completed)

1. **fix(auth):** seed user names only when missing.
2. **feat(users):** add profile and settings endpoints, schema, and migration.
3. **test(users):** cover profile and settings contracts.
4. **docs:** add the Phase 11 results and update the project map and work plan.

---

## 19. Phase 12 commit sequence (completed)

1. **feat(users):** add account deletion, the `User.deletedAt` migration, and
   the `auth_time` freshness check.
2. **test(users):** cover the deletion transaction, cleanup failures, stale
   authentication, and the deleted-account guard path.
3. **docs:** add the Phase 12 results and update the project map, operations
   runbook, README, and project skill.
