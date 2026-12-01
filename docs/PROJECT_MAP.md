# Sprout Trace API — Project Map

> Backend REST API for tracking cannabis strains, seeds, plants, growth logs, and harvests.
> Built with **NestJS 11**, **Prisma 7**, **PostgreSQL**, **Firebase Auth**, and **Cloudinary**.

---

## 1. At a glance

| Item | Value |
|---|---|
| Language | TypeScript 5.7 (Node.js, CommonJS output) |
| Node.js | 22 pinned in `.nvmrc`; `engines` accepts 22–26 |
| Framework | NestJS 11 (`@nestjs/platform-express`) |
| ORM / DB | Prisma 7 + PostgreSQL via `@prisma/adapter-pg` (`pg` Pool) |
| Local DB | Docker Compose PostgreSQL 16 (`docker-compose.yml`) |
| Auth | Firebase Admin SDK, global guard, `@Public()` opt-out |
| File uploads | Cloudinary signed uploads (server signs, client uploads) |
| API docs | Swagger UI at `/swagger-ui`, OpenAPI JSON at `/openapi.json` |
| Validation | `class-validator` + `class-transformer`, global `ValidationPipe` |
| Tests | Jest 30 + `ts-jest`; 33 unit spec files + 1 mocked E2E suite |
| Source size | 137 `.ts` files total (104 non-spec, 33 spec) |
| Global prefix | `api/v1` |

### Runtime bootstrap (`src/main.ts`)

1. Loads `.env` via `dotenv/config`.
2. Runs `validateEnv()` and fails fast on missing required variables.
3. Enables `helmet` security headers.
4. Enables CORS from the `CORS_ORIGINS` allowlist (permissive only outside production when unset).
5. Sets global prefix `api/v1`.
6. Registers `ValidationPipe({ transform: true, whitelist: true })`.
7. Initializes Firebase Admin from `FIREBASE_*` env vars.
8. Builds Swagger with Bearer auth, mounts `/swagger-ui` and `/openapi.json`.
9. Listens on `PORT` (default `3000`).

The root `AppModule` also registers a global `ThrottlerGuard` (100 requests / 60 s),
`AllExceptionsFilter` for the consistent error envelope, and `LoggingInterceptor`
for request IDs and latency logs.

---

## 2. Directory structure

```text
sprout-trace-api/
├── prisma/
│   ├── schema.prisma              # Single source of truth for the data model
│   ├── seed.ts                    # Idempotent demo fixtures (Phase 7)
│   └── migrations/                # 12 SQL migrations (init → Phase 7 traceability)
├── src/
│   ├── main.ts                    # Bootstrap: CORS, prefix, validation, Firebase, Swagger
│   ├── app.module.ts              # Root module (imports all feature modules)
│   ├── app.controller.ts          # GET / (liveness) + GET /health (DB readiness)
│   ├── app.service.ts
│   │
│   ├── auth/                      # Global authentication (Firebase)
│   │   ├── auth.module.ts         # @Global + APP_GUARD
│   │   ├── guards/firebase-auth.guard.ts
│   │   ├── decorators/public.decorator.ts
│   │   ├── decorators/current-user.decorator.ts
│   │   └── types/auth.type.ts     # CurrentUserContext
│   │
│   ├── common/                    # Cross-cutting primitives
│   │   ├── dto/pagination.dto.ts
│   │   ├── dto/pagination-filter.dto.ts
│   │   ├── dto/get-signature.dto.ts
│   │   ├── enums/entity-code-prefix.enum.ts
│   │   ├── enums/media.enum.ts
│   │   ├── filters/all-exceptions.filter.ts
│   │   ├── interceptors/logging.interceptor.ts
│   │   ├── ownership.module.ts    # Global OwnershipService wiring
│   │   ├── services/ownership.service.ts
│   │   └── utils/{string,date}.util.ts
│   │
│   ├── config/                    # Boot-time environment validation
│   │   └── env.validation.ts
│   │
│   ├── prisma/                    # @Global Prisma module
│   │   ├── prisma.module.ts
│   │   └── prisma.service.ts      # PrismaClient + PrismaPg adapter + lifecycle hooks
│   │
│   ├── users/                     # Internal user resolution (no controller)
│   │   ├── user.module.ts
│   │   ├── user.service.ts
│   │   ├── repository/user.repository.ts
│   │   └── interfaces/user.repository.interface.ts
│   │
│   ├── strains/                   # CRUD feature
│   │   ├── strains.{controller,service,module}.ts
│   │   ├── dto/                   # create, update, filter, item, details, response, dto
│   │   ├── interface/             # IStrainsRepository
│   │   └── repository/            # implementation + result types
│   │
│   ├── seeds/                     # CRUD feature
│   │   ├── seeds.{controller,service,module}.ts
│   │   ├── dto/
│   │   ├── interface/
│   │   └── repository/
│   │
│   ├── plants/                    # CRUD + polymorphic growth logs
│   │   ├── plants.{controller,service,module}.ts
│   │   ├── dto/                   # plant DTOs + growth-log base/5 subtypes/factory
│   │   ├── interface/
│   │   └── repository/            # plants + plants-growth-log
│   │
│   ├── harvests/                  # CRUD + timeline events
│   │   ├── harvests.{controller,service,module}.ts
│   │   ├── dto/
│   │   ├── interface/
│   │   └── repository/            # harvests + harvests-timeline
│   │
│   ├── metadata/                  # Enum/reference data endpoints
│   │   ├── metadata.controller.ts
│   │   └── metadata.module.ts
│   │
│   ├── media/                     # Cloudinary signed uploads
│   │   ├── media.{controller,service,module}.ts
│   │   ├── interface/media-provider.interface.ts
│   │   └── provider/cloudinary.provider.ts
│   │
│   └── @types/express.d.ts        # Request.user + request.id augmentation
│
├── test/
│   ├── app.e2e-spec.ts            # Mocked Prisma/Firebase smoke suite
│   └── jest-e2e.json
├── .env.example                   # DB, Firebase, Cloudinary, Compose variables
├── .nvmrc                         # Node 22 pin
├── docker-compose.yml             # Local PostgreSQL 16
├── README.md                      # Setup, scripts, migrations, deployment
├── eslint.config.mjs              # ESLint 9 flat config (TS, Prettier, sonarjs)
├── jest.config.ts                 # Unit-test config (rootDir: src)
├── nest-cli.json
├── package.json
├── prisma.config.ts               # Prisma CLI config (schema, migrations, seed, datasource)
├── tsconfig.json
└── tsconfig.build.json
```

---

## 3. Module map

| Module | Type | Controllers | Key providers | Notes |
|---|---|---|---|---|
| `AppModule` | root | `AppController` | `AppService`, `ThrottlerGuard` (`APP_GUARD`), `AllExceptionsFilter` (`APP_FILTER`), `LoggingInterceptor` (`APP_INTERCEPTOR`) | Imports all feature modules; global throttling, error envelope, and request logging |
| `AuthModule` | global | — | `FirebaseAuthGuard` (as `APP_GUARD`) | Every route is protected unless `@Public()` |
| `OwnershipModule` | global | — | `OwnershipService` | Verifies related records belong to the current user |
| `PrismaModule` | global | — | `PrismaService` | Exported to all modules |
| `UserModule` | feature | `UsersController` | `UserService`, `UserRepository` | Resolves the local user from Firebase identity (read-first, upsert on first login) and serves the profile/settings routes |
| `StrainsModule` | feature | `StrainsController` | service + repository | Soft-delete, user-scoped |
| `SeedsModule` | feature | `SeedsController` | service + repository | Soft-delete, user-scoped |
| `PlantsModule` | feature | `PlantsController` | service + 2 repositories | Growth logs added as a sub-resource; exports `PlantsService` for harvest-level logs |
| `HarvestsModule` | feature | `HarvestsController` | service + 2 repositories | Timeline and harvest-level growth-log sub-resources |
| `MetadataModule` | feature | `MetadataController` | — | Returns Prisma enum values |
| `MediaModule` | feature | `MediaController` | `MediaService`, `'MEDIA_PROVIDER'` → `CloudinaryProvider` | Provider is swappable via DI token |

---

## 4. Request lifecycle

```text
HTTP request
  │
  ├─ LoggingInterceptor (global) — assign/propagate x-request-id, log latency
  │
  ├─ ThrottlerGuard (global) — 100 requests / 60 s per client
  │
  ├─ FirebaseAuthGuard (global)
  │    ├─ @Public()? → allow
  │    ├─ Verify Bearer token via Firebase Admin (401 only for token failures)
  │    └─ Read local User by externalId; update only changed identity fields
  │       (upsert only on first login) → attach request.user
  │
  ├─ ValidationPipe (transform + whitelist)
  │
  ├─ Controller            (HTTP shape, @CurrentUser, ParseUUIDPipe, @Body/@Query/@Param)
  │
  ├─ Service               (orchestration, pagination, mapping, ownership checks)
  │
  ├─ Repository            (Prisma queries, userId + active scoping, includes)
  │
  ├─ PrismaService         (PostgreSQL via PrismaPg adapter)
  │
  └─ AllExceptionsFilter   (global) — consistent error body + requestId
```

Every response includes an `x-request-id` header. Error responses use
`{ statusCode, error, message, path, requestId, timestamp }`.

**Hard rule:** every data query is scoped by `userId` from `@CurrentUser()`. Client-supplied relation IDs (`strainId` on seeds/strains, `seedId`/`harvestId`/`motherPlantId` on plants, and `harvestId` on logs/timeline) are verified through `OwnershipService` before create/update. There is no cross-tenant access path.

---

## 5. Data model (`prisma/schema.prisma`)

### Entities

| Model | Purpose | Key fields / relations |
|---|---|---|
| `User` | Local user mirror of Firebase identity | `externalId` (unique), `email`, `name`, `telephone`, `active`, `deletedAt`; 1:1 `UserSettings` |
| `UserSettings` | Per-user notification and appearance preferences | unique `userId`; `emailNotifications`, `pushNotifications`, `language`, `theme`, `unitSystem`; cascading → `User` |
| `Strain` | Genetic profile | `code`, `type`, `genetics`, `thc`/`cbd` (percent), `floweringTime`; unique `[userId, name]`; owns seeds |
| `Seed` | Seed batch and plant provenance | `code`, `nombreCultivar`, `country`, `harvestYear` (integer), `daysTillHarvest` (integer), `totalSeeds`; unique `[userId, inscriptionCode]` and `[userId, strainId, batchNumber]`; → `Strain`, `User` |
| `Harvest` | Harvest cycle / collection of plants | `code`, `status`, `harvestType` (`PHOTOPERIOD`/`AUTOFLOWER`), dates, manual `totalYield` (grams), drying/curing/quality fields; → `User` |
| `HarvestTimeline` | Harvest event log | `date`, `event` (`HarvestTimelineEvent`), `description`, `createdAt` |
| `Plant` | Individual plant | `code`, `status`, `health`, `plantedDate`, `expectedHarvestDate`, `heightCm`, pH/EC/temperature/humidity, wet/dry weight (grams), `propagationType`, `motherPlantId`, `imageUrl`, `imagePublicId`; required → `Seed`, `Harvest`; strain derived through `Seed`; → `User` |
| `PlantGrowthLog` | Harvest-scoped polymorphic growth event | `date`, `type`, `phase`, `notes`, `harvestId` (required), `plantId` (optional attribution), `createdAt` |
| `GrowthMeasurementLog` | 1:1 detail for `MEASUREMENT` | `heightCm`/width/nodes/color/vigor/env, `createdAt` |
| `NutrientLog` | 1:1 detail for `NUTRIENTS` | nutrient, brand, dosage, method, pH/EC |
| `PestLog` | 1:1 detail for `PEST_ISSUE` | pest type, severity, symptoms, resolution |
| `TrainingLog` | 1:1 detail for `TRAINING` | technique, intensity, description |
| `TreatmentLog` | 1:1 detail for `SPECIAL_TREATMENT` | treatment type, product, reason, dosage |

Numeric conventions: THC/CBD are percentages, `totalYield` and plant weights are
grams, temperature is Celsius, humidity is a percentage, and EC is mS/cm. Phase 7
also normalized growth-log detail measurements and harvest drying/curing fields
to `Decimal`/integer columns, and added `createdAt` to append-only detail rows.

`Harvest.totalYield` is manually entered. Harvest details add two computed
fields: `plantYieldTotal` (sum of active plant `dryWeight`) and
`yieldDifference` (`totalYield - plantYieldTotal`). A harvest with
`status = COMPLETED` must have `totalYield`.

### Enums

`StrainType`, `GrowDifficulty`, `YieldLevel`, `HarvestStatus`, `HarvestType` (`PHOTOPERIOD`, `AUTOFLOWER`), `QualityGrade`, `HarvestTimelineEvent`, `PlantStatus`, `PlantHealth`, `PlantPhase`, `PlantPropagationType` (`SEED`, `CLONE`), `PlantGrowthLogType`, `NutrientApplicationMethod`, `TrainingTechnique`, `TrainingIntensity`, `PestType`, `PestSeverity`, `TreatmentType`.

### Relationship summary

```text
User 1─* Strain 1─* Seed 1─* Plant *─1 Harvest
User 1─* Seed
User 1─* Plant
Plant 0..1 ── mother ──* Plant (clones)
User 1─* Harvest 1─* HarvestTimeline
Harvest 1─* PlantGrowthLog *─1 Plant (optional attribution)
User 1─1 UserSettings
PlantGrowthLog 1─1 GrowthMeasurementLog | NutrientLog | PestLog | TrainingLog | TreatmentLog
```

A plant derives its strain through `Seed.strain`; there is no direct
`Plant.strainId`. `Plant.seedId` and `Plant.harvestId` are required, and the
provenance fields are immutable after creation.

### Soft delete

Every domain table has `active Boolean @default(true)`. Deletes set `active = false`; reads filter `active: true`.

Phase 3 uses a **blocking** dependency policy:

- `Strain` delete returns `409 Conflict` while active plants or seeds reference it.
- `Harvest` delete returns `409 Conflict` while active plants reference it.
- `Seed` delete returns `409 Conflict` while active plants reference it.

The checks live in repository `hasActiveDependents` methods and are enforced by
the services before the soft delete. A seed's `strainId` is also immutable while
active plants reference the seed, because those plants derive their strain
through it.

### Entity codes

Generated in `src/common/utils/string.util.ts` as `PREFIX-YYYYMMDD-NNNNNN`:

| Prefix | Entity |
|---|---|
| `ST` | Strain |
| `SD` | Seed |
| `PL` | Plant |
| `HV` | Harvest |

---

## 6. API surface

All routes are prefixed with `/api/v1`. Every route requires a Firebase Bearer token unless marked public.

| Method | Path | Purpose | Auth |
|---|---|---|---|
| GET | `/` | Greeting / liveness check | Public |
| GET | `/health` | Readiness check with database ping | Public |
| GET | `/plants` | List plants (paginated + filters) | Yes |
| GET | `/plants/:id` | Plant details with paginated logs | Yes |
| POST | `/plants` | Create plant | Yes |
| PATCH | `/plants/:id` | Update plant | Yes |
| DELETE | `/plants/:id` | Soft-delete plant | Yes |
| POST | `/plants/:id/growth-logs` | Add typed growth log | Yes |
| GET | `/seeds` | List seeds | Yes |
| GET | `/seeds/:id` | Seed details | Yes |
| POST | `/seeds` | Create seed | Yes |
| PATCH | `/seeds/:id` | Update seed | Yes |
| DELETE | `/seeds/:id` | Soft-delete seed | Yes |
| GET | `/strains` | List strains | Yes |
| GET | `/strains/:id` | Strain details | Yes |
| POST | `/strains` | Create strain | Yes |
| PATCH | `/strains/:id` | Update strain | Yes |
| DELETE | `/strains/:id` | Soft-delete strain | Yes |
| GET | `/harvests` | List harvests | Yes |
| GET | `/harvests/:id` | Harvest details + paginated plants/timeline | Yes |
| POST | `/harvests` | Create harvest | Yes |
| PATCH | `/harvests/:id` | Update harvest | Yes |
| DELETE | `/harvests/:id` | Soft-delete harvest | Yes |
| POST | `/harvests/:id/timeline` | Add timeline event | Yes |
| POST | `/harvests/:id/growth-logs` | Add a harvest-level growth log (optional plant attribution) | Yes |
| GET | `/harvests/:id/growth-logs` | List growth logs for a harvest (optional `plantId` filter) | Yes |
| GET | `/metadata/harvest-timeline-events` | List timeline enum values | Yes |
| GET | `/metadata/enums` | List every domain enum value | Yes |
| GET | `/users/me` | Current user profile with settings | Yes |
| PATCH | `/users/me` | Update `name` and `telephone` | Yes |
| PATCH | `/users/me/settings` | Update notification and appearance preferences | Yes |
| DELETE | `/users/me` | Soft-delete and anonymize the current account | Yes, fresh auth |
| GET | `/media/signature/:folder` | Cloudinary upload signature scoped to `<folder>/<userId>` | Yes |
| GET | `/swagger-ui` | Swagger UI | — |
| GET | `/openapi.json` | OpenAPI document | — |

### List filters

| Resource | Filters |
|---|---|
| Plants | `page`, `limit`, `status`, `health`, `propagationType`, `strainId`, `harvestId`, `search` |
| Seeds | `page`, `limit`, `strainId`, `country`, `harvestYear` (integer), `search` |
| Strains | `page`, `limit`, `type`, `search` |
| Harvests | `page`, `limit`, `status`, `harvestType`, `search` |

Pagination defaults: `page = 1`, `limit = 10`, max `100`. Responses wrap data as `{ pagination, data }`; `pagination` includes `page`, `limit`, `total`, `totalPages`, `hasNext`, and `hasPrevious`.

### Detail collection filters

| Resource | Filters | Response metadata |
|---|---|---|
| Plant details | `logsPage`, `logsLimit` (max `100`), `logsFrom`, `logsTo` | `growthLogsPagination` |
| Harvest details | `plantsPage`, `plantsLimit`, `timelinePage`, `timelineLimit`, `timelineFrom`, `timelineTo` | `plantsPagination`, `timelinePagination` |
| Harvest growth logs | `page`, `limit`, `type`, `plantId`, `from`, `to` | standard `pagination` |

Nested collections default to `10` rows per page. Harvest create/update responses
use the same default caps and include totals. A plant timeline contains both
plant-attributed logs and harvest-wide logs for the same harvest; each response
log exposes `scope` (`PLANT` or `HARVEST`).

---

## 7. Layer conventions

### Controllers
- Thin: parse HTTP input, call service, return result.
- Always inject `@CurrentUser() user: CurrentUserContext` and pass `user.id`.
- No Prisma or business logic.

### Services
- Orchestration + existence checks (`NotFoundException`).
- Pagination via `PaginationDTO.mapper(...)`.
- Map entities to response DTOs (`XxxDTO.fromEntity(...)`).
- Return response wrappers for lists.

### Repositories
- One class per aggregate, implementing an interface from `interface/`.
- All Prisma access lives here.
- List queries use `this.prisma.$transaction([count, findMany])`.
- Every `where` includes `userId` and `active: true`.
- List includes are minimal: never join relations the list DTO does not use.
- Use filtered `_count` for list counters instead of loading child rows.
- Detail includes with nested collections use `take`/`skip` plus a filtered `_count`.
- Result shapes with `include` are declared in `repository/*.repository.types.ts`.

### DTOs
- `CreateXxxDTO` validates input and exposes `toEntity(userId)` returning a Prisma create input.
- `UpdateXxxDTO` extends `PartialType(CreateXxxDTO)` (from `@nestjs/swagger`).
- `XxxDTO` / `XxxItemDTO` / `XxxDetailsDTO` expose static `fromEntity(...)` mappers.
- `XxxResponseDTO` wraps `{ pagination, data }`.
- `XxxFiltersDTO` extends `PaginationFilterDTO`.
- Date fields in response DTOs are ISO strings, never raw `Date` objects.
- Nested Prisma entities are mapped through DTOs (`HarvestTimelineDTO`, `PlantGrowthLogDTO`) instead of leaking raw records.
- File names are kebab-case; class names use the `DTO` suffix.

### Growth logs (polymorphic pattern)
1. `CreatePlantGrowthLogDTO` carries `type`, optional `plantId`, and optional
   detail payloads.
2. `PlantGrowthLogDTOFactory.createFromDTO()` picks the concrete DTO class.
3. Each subtype extends `PlantGrowthLogBaseDTO` and implements
   `toPrismaCreateInput({ plantId, harvestId })`.
4. `PlantGrowthLogRepository.addGrowthLog()` persists the nested create.
5. Logs are harvest-scoped: `harvestId` is required, `plantId` is optional. A
   plant-attributed log must reference a plant in the same harvest; the Phase 7
   database trigger enforces this for new writes.
6. `POST /plants/:id/growth-logs` creates a plant log;
   `POST /harvests/:id/growth-logs` creates a harvest log with optional plant
   attribution. `GET /plants/:id` merges plant logs with harvest-wide logs.

---

## 8. Auth flow

1. Client sends `Authorization: Bearer <firebase-id-token>`.
2. `FirebaseAuthGuard` (registered globally in `AuthModule`) verifies the token.
3. Guard calls `UserService.resolveFromExternalIdentity({ externalId, email, name })`.
4. `UserRepository.findByExternalId()` reads the local `User`; `updateIdentity()`
   syncs `email` and seeds `name` only when the stored name is missing.
   `upsertByExternalId()` runs only on first login.
5. Inactive users are rejected before any identity update.
6. Guard attaches `{ id, email, roles, username, authTime }` to `request.user`.
7. Controllers read it through `@CurrentUser()`.

`authTime` is the Firebase `auth_time` claim in seconds. `DELETE /users/me`
rejects a token older than 300 seconds with `401 Reauthentication required`.

Use `@Public()` on a controller or handler to bypass the guard.

### Account deletion flow

1. `DELETE /users/me` verifies `authTime` is at most 5 minutes old.
2. Loads the user and collects the non-null `Plant.imagePublicId` values.
3. Runs one transaction: sets `active = false` on plants, seeds, harvests, and
   strains; deletes the `UserSettings` row; and sets the user `active = false`,
   `deletedAt`, and nulls `email`/`name`/`telephone`.
4. Deletes each Cloudinary asset best-effort after the commit.
5. Deletes the Firebase identity with the Admin SDK after the commit.
6. Returns `204`. Later requests with the preserved `externalId` resolve to the
   inactive row and return `403 User disabled`.

---

## 9. Media flow

- `GET /media/signature/:folder` validates `folder` against `MediaFolder` (`plants`, `seeds`, `strains`, `harvests`, `avatars`).
- The signature endpoint scopes the returned folder to the authenticated user: `<folder>/<userId>`.
- `MediaService` delegates to the injected `'MEDIA_PROVIDER'` token.
- `CloudinaryProvider` signs `{ timestamp, folder }` with SHA-256 and returns `{ signature, timestamp, folder, uploadUrl, apiKey }`.
- The client uploads directly to Cloudinary with that signature.
- `CloudinaryProvider.deleteAsset(publicId)` removes replaced or soft-deleted plant images; cleanup is best-effort and never fails the request.
- Account deletion also deletes every referenced plant image after the database commit; failures are logged.

---

## 10. Configuration

### Environment variables (`.env.example`)

| Variable | Used by |
|---|---|
| `DATABASE_URL` | `PrismaService`, `prisma.config.ts` |
| `DATABASE_POOL_MAX` | `pg` pool size (default `10`) |
| `FIREBASE_PROJECT_ID` | Firebase Admin init |
| `FIREBASE_CLIENT_EMAIL` | Firebase Admin init |
| `FIREBASE_PRIVATE_KEY` | Firebase Admin init (`\n` escaped) |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary config |
| `CLOUDINARY_API_KEY` | Cloudinary config + signature response |
| `CLOUDINARY_API_SECRET` | Cloudinary signing |
| `CLOUDINARY_UPLOAD_URL` | Returned as `uploadUrl` in signature responses |
| `PORT` | HTTP port (default `3000`) |
| `CORS_ORIGINS` | Comma-separated CORS allowlist; unset allows all origins outside production |
| `POSTGRES_USER` | Docker Compose only (default `sprout`) |
| `POSTGRES_PASSWORD` | Docker Compose only (default `sprout`) |
| `POSTGRES_DB` | Docker Compose only (default `sprout_trace`) |
| `POSTGRES_PORT` | Docker Compose host port (default `5432`) |

### Scripts

```bash
npm run start:dev            # watch mode
npm run build                # nest build
npm run start:prod           # node dist/main
npm run lint                 # ESLint --fix
npm run lint:ci              # ESLint without fixes
npm run format               # Prettier
npm run test                 # Jest unit tests
npm run test:cov             # coverage
npm run test:e2e             # mocked Prisma/Firebase E2E smoke tests
npm run prisma:generate      # prisma generate
npm run prisma:validate      # prisma validate
npm run prisma:format        # prisma format
npm run prisma:migrate:dev   # prisma migrate dev
npm run prisma:migrate:deploy # prisma migrate deploy
npm run prisma:migrate:status # prisma migrate status
npm run prisma:studio        # prisma studio
npm run db:seed              # idempotent demo fixtures (set SEED_DEMO_DATA=true in production)
```

Local PostgreSQL: `docker compose up -d postgres`.

---

## 11. Testing

- Unit config: `jest.config.ts`, `rootDir: src`, `testRegex: .*\.spec\.ts$`, path alias `src/*`.
- Tests are colocated: `*.service.spec.ts`, `*.controller.spec.ts`, `*.repository.spec.ts`, `*.util.spec.ts`.
- Pattern: `Test.createTestingModule({ providers: [...] })` with repositories mocked via `useValue: { method: jest.fn() }`.
- Coverage excludes `main.ts`, modules, interfaces/types, validation-only `*.dto.ts`, and auth decorators.
- E2E config: `test/jest-e2e.json`, `rootDir: ..`, `moduleNameMapper` for `src/*`, regex `test/.*\.e2e-spec\.ts$`.
- E2E mocks `PrismaService` and `firebase-admin`; it covers the public greeting, health success/failure, auth rejection, and an authenticated plant-list happy path. No live database or Firebase credentials are required.

---

## 12. Observations & known inconsistencies

These are useful to know before changing code; none are blockers.

1. **Error types:** Phase 2 replaced the remaining plain `Error` throws in seeds/strains with Nest HTTP exceptions. Phase 3 consolidated Prisma and HTTP error mapping into `AllExceptionsFilter`.
2. **Cloudinary URL var:** Phase 2 standardized `CloudinaryProvider` and `.env.example` on `CLOUDINARY_UPLOAD_URL`, which is validated at boot.
3. **Legacy columns removed:** Phase 7 dropped `Seed.flavorProfile` (use `Seed.flavor`) and `Strain.gennetics` (use `Strain.genetics`).
4. **Swagger schemas:** Phase 3 enabled the `@nestjs/swagger` CLI plugin and added controller tags/operations/response decorators. Generated metadata is present in `dist`; a live `/openapi.json` snapshot still requires a runnable DB/Firebase environment.
5. **Soft-delete conflicts:** Deletes now return `409` while active dependents exist; this is a deliberate behavior change from silently creating orphaned active records.
6. **Interface folder naming:** mostly `interface/` (singular), but `users/interfaces/`.
7. **Update input styles differ:** Seeds/Strains pass `Prisma.*UpdateInput` directly; Plants use an explicit field-mapping `update` method.
8. **`UserModule` has no controller** — users are only provisioned through auth.
9. **Local operations:** Phase 5 added Docker Compose for PostgreSQL 16, a public `GET /health` readiness endpoint, Node 22 pinning, and a CI pipeline that runs Prisma validation, unit tests, mocked E2E tests, and the build.
10. **`User` has no `role` column** — roles are read from Firebase custom claims (`payload.roles`) and never persisted.
11. **`Harvest` has no `strainId`** — strain association is derived through `Plant.seed.strain`; a harvest can contain multiple strains.
12. **Plant provenance is required and immutable:** `Plant.seedId` and `Plant.harvestId` are required, and `seedId`, `harvestId`, `propagationType`, and `motherPlantId` cannot change after creation. `PlantGrowthLog.plantId` is optional, so harvest-wide logs are allowed.
13. **Phase 4 bounded nested reads:** plant/harvest details paginate nested collections and return `*Pagination` metadata; list endpoints no longer load unused growth logs/timelines, and strain lists use filtered `_count`.
14. **Migration constraints:** `20260810211230_linking_harvert_to_plant_growth_log` adds required `PlantGrowthLog.harvestId` without a default, so it is only safe on an empty table. The Phase 7 migration is intentionally strict and aborts on plant/seed strain mismatches, growth-log/harvest mismatches, or duplicate seed identifiers. The Phase 4, Phase 6, and Phase 7 migrations are applied to the current Neon database; all 26 Phase 7 check constraints are validated.
15. **Seed fixtures:** `npm run db:seed` runs idempotent demo fixtures from `prisma/seed.ts`. It refuses to run in production unless `SEED_DEMO_DATA=true`.
16. **Numeric normalization:** Phase 6 made `Strain.thc`/`cbd`, `Seed.harvestYear`, `Harvest.totalYield`, and the plant environment/weight fields numeric. Phase 7 normalized growth-log detail measurements, harvest drying/curing fields, and `Seed.daysTillHarvest`. Units are percent, grams, Celsius, percent humidity, and mS/cm for EC. See `docs/PHASE_6_RESULTS.md` and `docs/PHASE_7_RESULTS.md`.
17. **`HarvestType` vocabulary:** the enum values are now `PHOTOPERIOD` and `AUTOFLOWER`; the old Spanish values no longer exist.
18. **Phase 7 traceability:** plants derive their strain through their required seed; the denormalized `Plant.strainId` column was removed. The Phase 7 migration is applied and its constraints are validated.
19. **Germination is derived:** `Seed.germinated` and `Seed.germinationRate` were dropped. Responses expose `germinatedCount` (active `SEED`-propagated plants for the seed) and a computed `germinationRate`; clones are excluded.
20. **Harvest yield is split:** `Harvest.totalYield` is manually entered; details add computed `plantYieldTotal` (sum of active plant `dryWeight`) and `yieldDifference`. Completed harvests require `totalYield`.
21. **Seed identity:** `Seed` is unique by `[userId, inscriptionCode]` and `[userId, strainId, batchNumber]`. A seed's strain is immutable while active plants reference it.
22. **Clone rules:** `PlantPropagationType.CLONE` requires `motherPlantId`; `SEED` plants cannot reference a mother. Propagation type and mother are immutable.
23. **Growth-log integrity:** the Phase 7 trigger enforces plant/harvest consistency for new writes. The range/ordering checks were added as `NOT VALID` and are validated on the current database; fresh environments must run `npm run prisma:validate-constraints` after deployment.

---

## 13. Quick mental model

```text
Strain → Seed → Plant ─┬─→ Harvest → Timeline
                       └─→ Harvest-scoped GrowthLogs (optional plant attribution)
Plant clones → mother Plant (self-relation)
User owns everything; every query filters by userId + active.
Controllers are thin; Services orchestrate; Repositories own Prisma; DTOs map.
Firebase token → local User → request.user → @CurrentUser().
```

---

*Generated from the repository working tree after Phase 8 documentation
cleanup (2026-11-20).*
