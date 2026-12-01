---
name: sprout-trace-api
description: Use when working in the Sprout Trace API repository (NestJS 11 + Prisma 7 + PostgreSQL). Covers the layered Controller → Service → Repository → Prisma architecture, user-scoped soft-delete queries, DTO mapping conventions, Firebase auth, polymorphic growth logs, Cloudinary media, and the project's Jest testing patterns.
---

# Sprout Trace API — Working Skill

Operational guide for making changes in this repository without breaking its conventions.
Read `docs/PROJECT_MAP.md` for the full structural map.

## When to use this skill

- Adding or changing an API endpoint, module, service, repository, or DTO.
- Touching Prisma schema, migrations, or query includes.
- Working on auth, user provisioning, media signatures, or growth logs.
- Writing or fixing Jest unit/e2e tests.

## Non-negotiable rules

1. **Scope every query by user.** Every Prisma `where` must include `userId` (from `@CurrentUser()`) and `active: true` for reads.
2. **Verify relation ownership.** Client-supplied `strainId` (seeds/strains), `seedId`, `harvestId`, and `motherPlantId` (plants) must pass through `OwnershipService` before `connect` in a create/update.
3. **Soft delete only, and block active dependents.** `DELETE` handlers set `active = false`; never hard-delete domain rows. Strains/harvests/seeds return `409 Conflict` while active child records exist. A seed's strain is also immutable while active plants reference it.
4. **Keep the layers.** Controllers do HTTP only; Services orchestrate; Repositories own Prisma; DTOs own mapping.
5. **Respect the global guard.** All routes require Firebase auth. Use `@Public()` only for genuinely public endpoints.
6. **Do not bypass DTOs.** Inputs are validated by `class-validator`; the global `ValidationPipe` has `whitelist: true`, so unknown fields are silently dropped.
7. **Validate IDs and bounds.** Use `ParseUUIDPipe` on route params, `@IsUUID()` on relation IDs, and `@MaxLength(100)` on search filters.
8. **Follow naming.** `*.controller.ts`, `*.service.ts`, `*.module.ts`, `*.repository.ts`, `*.repository.types.ts`, `*.dto.ts`, `*.spec.ts`; classes use the `DTO` suffix.
9. **Return ISO date strings.** Response DTOs never expose raw `Date` objects; map nested Prisma records through DTOs such as `HarvestTimelineDTO` and `PlantGrowthLogDTO`.
10. **Bound nested reads.** List queries include only relations the response uses. Detail queries with child collections use `take`/`skip` plus a filtered `_count`, and expose pagination metadata.
11. **Keep provenance immutable.** A plant's `seedId`, `harvestId`, `propagationType`, and `motherPlantId` cannot change after creation. A plant derives its strain through `Plant.seed.strain`; never reintroduce `Plant.strainId`.

## Golden path: add a new CRUD resource

Use `plants/` or `harvests/` as the reference implementation.

```text
src/<resource>/
├── <resource>.controller.ts     # routes + @CurrentUser
├── <resource>.service.ts        # orchestration + NotFoundException + pagination
├── <resource>.module.ts         # wires providers (PrismaModule is global)
├── dto/
│   ├── create-<resource>.dto.ts # validation + toEntity(userId)
│   ├── update-<resource>.dto.ts # extends PartialType(Create...)
│   ├── <resource>.dto.ts        # static fromEntity()
│   ├── <resource>-details.dto.ts
│   ├── <resource>-item.dto.ts   # if list and detail shapes differ
│   ├── <resource>-response.dto.ts # { pagination, data }
│   └── <resource>-filter.dto.ts # extends PaginationFilterDTO
├── interface/
│   └── <resource>-repository.interface.ts
└── repository/
    ├── <resource>.repository.ts
    └── <resource>.repository.types.ts
```

Checklist:

1. Add the Prisma model + `active` flag + indexes, then create a migration.
2. Create the DTOs; `CreateXxxDTO.toEntity(userId)` returns `Prisma.XxxCreateInput` and generates a code via `generateCode(EntityCodePrefix.XXX)` when the entity has a `code`.
3. Implement the repository interface; list queries use `$transaction([count, findMany])` with `orderBy: { createdAt: 'desc' }`, and include only relations the list DTO uses.
4. Implement the service: pagination with `PaginationDTO.mapper`, map with `XxxDTO.fromEntity`, throw `NotFoundException` when missing, and call `OwnershipService` for relation IDs.
5. Add the controller with `@Get`, `@Get(':id')`, `@Post`, `@Patch(':id')`, `@Delete(':id')`; use `ParseUUIDPipe` on every `:id` param. Add `@ApiTags`, `@ApiBearerAuth`, `@ApiOperation`, and response decorators.
6. Register the module in `src/app.module.ts`.
7. Add spec files for service, controller, and repository following existing mocks.

## Growth logs

Growth logs are polymorphic and harvest-scoped:

- Request body: `CreatePlantGrowthLogDTO` with `type`, optional `plantId`, and one optional detail object.
- `PlantGrowthLogDTOFactory.createFromDTO()` selects the concrete DTO.
- Each subtype extends `PlantGrowthLogBaseDTO` and implements `toPrismaCreateInput({ plantId, harvestId })`.
- Add a new log type in four places: Prisma enum + detail model, `PlantGrowthLogType`, a DTO subtype, and a `case` in the factory.
- `PlantGrowthLog.harvestId` is required; `plantId` is optional attribution.
- `POST /plants/:id/growth-logs` creates a plant log. `POST /harvests/:id/growth-logs` creates a harvest-level log with optional `plantId`; `GET /harvests/:id/growth-logs` lists them.
- A plant timeline (`GET /plants/:id`) merges the plant's own logs with harvest-wide logs for the same harvest.
- Responses include `scope: 'PLANT' | 'HARVEST'` and `createdAt`.
- The Phase 7 trigger enforces that an attributed plant belongs to the log's harvest. Keep this invariant when changing log creation.

## Auth

- `AuthModule` is `@Global()` and registers `FirebaseAuthGuard` as `APP_GUARD`.
- The guard verifies the Firebase ID token, then reads the local user by `externalId`.
- `UserService` syncs `email` and seeds `name` only when the stored name is missing; `upsertByExternalId` runs only on first login and does not overwrite `name` on its update branch.
- Only token-verification failures become `401`; user-resolution/database errors propagate.
- Disabled users throw `ForbiddenException` (`403`).
- `request.user` is `CurrentUserContext` (`id`, `email`, `roles`, `username`, `authTime`).
- Roles come from Firebase custom claims and are **not** persisted.
- To make a route public: `@Public()` on the handler or controller.

## Users

- `UsersController` serves `GET /users/me`, `PATCH /users/me`, `PATCH /users/me/settings`, and `DELETE /users/me`; all are scoped to `@CurrentUser().id`.
- `UserSettings` is 1:1 with `User` (unique `userId`, cascading delete). A missing row reads as defaults: `emailNotifications: true`, `pushNotifications: false`, `language: 'en'`, `theme: 'system'`, `unitSystem: 'metric'`.
- `PATCH /users/me` updates `name` and `telephone`. `name` is trimmed, 1–120 chars, and cannot be `null` or whitespace only. `telephone: null` clears it.
- Settings fields use `@ValidateIf(... !== undefined)`, not `@IsOptional()`, so `null` returns `400` instead of reaching a non-nullable column.
- The auth guard must not overwrite a user-edited `name`; preserve the seed-only-when-missing behavior.
- `DELETE /users/me` requires `authTime` at most 300 seconds old (`401 Reauthentication required` otherwise). It runs one transaction: soft-deletes plants, seeds, harvests, and strains; deletes the settings row; and sets the user `active = false`, `deletedAt`, and null `email`/`name`/`telephone`. Then it deletes the Cloudinary plant images and the Firebase identity best-effort after the commit. The preserved `externalId` makes later requests `403`; the nulled unique email allows a new sign-up.

## Prisma

- `PrismaService` is global and uses `@prisma/adapter-pg` with a `pg` `Pool` built from `DATABASE_URL`; pool size comes from `DATABASE_POOL_MAX` (default `10`).
- Schema lives at `prisma/schema.prisma`; CLI config at `prisma.config.ts`.
- Prefer the npm wrappers: `npm run prisma:generate`, `npm run prisma:migrate:dev -- --name <name>`, `npm run prisma:migrate:deploy`, `npm run prisma:migrate:status`, `npm run prisma:studio`, `npm run prisma:validate`.
- `npm run db:seed` runs idempotent demo fixtures from `prisma/seed.ts`; it refuses to run in production unless `SEED_DEMO_DATA=true`.
- Numeric fields: `Strain.thc`/`cbd` are percentages, `Seed.harvestYear` and `Seed.daysTillHarvest` are integers, `Harvest.totalYield` is grams, `Plant.wetWeight`/`dryWeight` are grams, `temperature` is Celsius, `humidity` is a percentage, and `ec` is mS/cm. Phase 7 normalized growth-log detail measurements and harvest drying/curing fields too. Map Prisma `Decimal` values to numbers in DTOs with `?.toNumber()`.
- **Plant provenance:** `Plant.seedId` is required and `Plant.strainId` does not exist. Read the strain through `Plant.seed.strain`. `propagationType` is `SEED` (default) or `CLONE`; clones require `motherPlantId`, seed-grown plants cannot have one. `seedId`, `harvestId`, `propagationType`, and `motherPlantId` are immutable after creation.
- **Harvest membership:** `Plant.harvestId` is required and immutable. A harvest is a collection of plants; `Harvest.totalYield` is manual, while details add computed `plantYieldTotal` (sum of active plant `dryWeight`) and `yieldDifference`. A completed harvest requires `totalYield`.
- **Seed identity and germination:** seeds are unique by `[userId, inscriptionCode]` and `[userId, strainId, batchNumber]`. Germination is derived from active `SEED`-propagated plants (`germinatedCount` and computed `germinationRate`); there are no stored germination columns. A seed's strain cannot change while active plants reference it.
- Define reusable `include` result shapes in `repository/*.repository.types.ts` (e.g. `PlantWithSeedStrainHarvest`).
- Use filtered `_count` for list counters (`_count: { select: { plants: { where: { active: true, propagationType: 'SEED' } } } }`) instead of loading child rows.
- Bound nested detail collections with `take`/`skip` and return pagination metadata: `page`, `limit`, `total`, `totalPages`, `hasNext`, `hasPrevious`.
- Prefer `connect` for relations in create/update inputs.
- The Phase 7 migration (`20261107120000_phase7_traceability_model`) is intentionally strict: it aborts on plant/seed strain mismatches, growth-log/harvest mismatches, and duplicate seed identifiers. It is applied to the current Neon database. Its range/ordering checks were added as `NOT VALID` and are now validated; run `npm run prisma:validate-constraints` after deploying to a fresh environment.
- Prisma known-request errors are mapped globally by `AllExceptionsFilter` (`P2002 → 409`, `P2025 → 404`, FK/validation errors → `400`). Services may still throw explicit `NotFoundException` / `ConflictException` for domain cases.
- Error responses use `{ statusCode, error, message, path, requestId, timestamp }`; `LoggingInterceptor` propagates `x-request-id` and logs latency.

## Bootstrap and security

- `src/main.ts` calls `validateEnv()` before boot; required env keys are listed in `src/config/env.validation.ts`.
- CORS uses `CORS_ORIGINS` (comma-separated). When unset, all origins are allowed only outside production.
- `helmet` is enabled; CSP is disabled so Swagger UI still loads.
- `ThrottlerModule` + `ThrottlerGuard` are global: 100 requests per 60 seconds per client.
- `OwnershipModule` is global and exposes `OwnershipService`.
- `PrismaModule` is global; feature modules should not import it again.
- `GET /` is public liveness; `GET /health` is public readiness and pings the database with `SELECT 1`, returning `503` on failure.
- Swagger uses the `@nestjs/swagger` CLI plugin configured in `nest-cli.json`; controller annotations supply tags, auth, operations, and response types.

## Media

- `MediaService` injects the `'MEDIA_PROVIDER'` token; `CloudinaryProvider` is the implementation.
- `GET /media/signature/:folder` validates the folder against `MediaFolder` and returns a folder scoped to the authenticated user: `<folder>/<userId>`.
- `CloudinaryProvider.deleteAsset(publicId)` removes replaced or soft-deleted plant images. Cleanup is best-effort and must never fail the request.
- Account deletion collects every non-null `Plant.imagePublicId` (including inactive plants) before the transaction and deletes those assets after the commit; failures are logged per public ID.
- `Plant.imagePublicId` stores the Cloudinary public ID; a non-null value must start with `plants/<userId>/`.
- To swap providers, implement `IMediaProvider` and change the `useClass` in `media.module.ts`.
- The provider reads `CLOUDINARY_UPLOAD_URL`, which is validated at boot and documented in `.env.example`.

## Testing

- Colocate specs: `<name>.service.spec.ts`, `<name>.controller.spec.ts`, `<name>.repository.spec.ts`.
- Use `Test.createTestingModule({ providers: [...] })` and mock repositories with `useValue: { method: jest.fn() }`.
- Cast partial Prisma entities with `as Plant` / `as any` when only the used fields matter.
- Run: `npm run test`, `npm run test:cov`, `npm run test:e2e`.
- E2E builds the full `AppModule` with `PrismaService` overridden by a mock and `firebase-admin` mocked; no live DB/Firebase is required.
- E2E config maps `src/*` and scopes tests to `test/`.
- Coverage ignores modules, interfaces, `main.ts`, validation-only DTOs, and auth decorators.

## Commands

```bash
docker compose up -d postgres
npm run start:dev
npm run build
npm run lint
npm run lint:ci
npm run format
npm run test
npm run test:e2e
npm run prisma:generate
npm run prisma:migrate:dev -- --name <name>
npm run prisma:migrate:deploy
npm run prisma:validate-constraints
npm run prisma:validate
npm run db:seed
```

## Known pitfalls

| Pitfall | Guidance |
|---|---|
| Missing `userId` in a query | Data leak across users; always include it |
| Trusting a client-supplied relation ID | Verify it with `OwnershipService`; otherwise cross-tenant injection is possible |
| Hard delete | Use `active: false` |
| Deleting a parent with active children | Return `409 Conflict` via `hasActiveDependents`; do not silently orphan records |
| Raw `Date` in a response DTO | Return `.toISOString()` and map nested entities through DTOs |
| Plain `Error` in services | Prefer `NotFoundException` / `BadRequestException` |
| Missing env at boot | Add required keys to `src/config/env.validation.ts`; boot fails fast |
| Unbounded nested include | Add `take`/`skip` and a filtered `_count`; return `*Pagination` metadata |
| Unused relation in a list include | Remove it; use filtered `_count` if only a count is needed |
| User upsert on every request | Read by `externalId` first; write only when identity fields change |
| `flavorProfile` / `gennetics` | Both were dropped in Phase 7; use `Seed.flavor` and `Strain.genetics` |
| `Plant.harvestId` and `Plant.seedId` required | A plant cannot exist without a seed or harvest. Both are immutable, as are `propagationType` and `motherPlantId` |
| Adding `Plant.strainId` | Do not; the strain is derived through `Plant.seed.strain` |
| Clone without a mother | `CLONE` requires `motherPlantId`; `SEED` plants cannot have one |
| Changing a seed's strain | Blocked while active plants reference the seed; those plants derive their strain through it |
| Stored germination | Do not add columns; germination is derived from active `SEED`-propagated plants |
| Manual vs computed yield | `Harvest.totalYield` is manual; `plantYieldTotal` and `yieldDifference` are computed. Completed harvests require `totalYield` |
| Harvest-level growth log | Logs are harvest-scoped; `plantId` is optional attribution and must belong to the same harvest |
| `HarvestType` values | Use `PHOTOPERIOD` / `AUTOFLOWER`; the old Spanish values were renamed in Phase 6 |
| Numeric strings | Use the numeric DTO validators and `Decimal` fields; do not reintroduce string parsing in services |
| Phase 6 migration | `20261104130000_phase6_numeric_normalization_and_harvest_type` is applied to the current Neon database; validate it on disposable PostgreSQL and back up before applying to a new production environment |
| Phase 7 migration | `20261107120000_phase7_traceability_model` is strict and applied to the current Neon database; fix strain/log/seed duplicates first, then run `npm run prisma:validate-constraints` after deploy |
| `PlantGrowthLog.harvestId` migration | `20260810211230_linking_harvert_to_plant_growth_log` is only safe on an empty table; use expand/contract on populated databases |
| Cloudinary upload URL | Use `CLOUDINARY_UPLOAD_URL`; it is validated at boot |
| `whitelist: true` | Un-decorated fields are stripped from requests |
| Enum source | Import enums from `@prisma/client`; keep `GET /metadata/enums` in sync when adding an enum |

## Definition of done

- [ ] Query scoped by `userId` + `active`
- [ ] Client-supplied relation IDs verified with `OwnershipService`
- [ ] Plant provenance stays seed-based; provenance fields remain immutable
- [ ] Growth logs remain harvest-scoped; attributed plants belong to the harvest
- [ ] Germination and harvest yield totals remain derived, not stored
- [ ] DTO validation + mapping added; `ParseUUIDPipe` on route IDs
- [ ] Service returns a response DTO, not a raw Prisma entity
- [ ] Response dates are ISO strings; nested records use DTO mappers
- [ ] List includes are minimal; detail child collections are bounded with pagination
- [ ] Delete path blocks active dependents
- [ ] Module registered (if new)
- [ ] Specs added/updated
- [ ] `npm run lint:ci`, `npm run test`, and `npm run test:e2e` pass
- [ ] Migration committed if the schema changed
