# Phase 11 Plan — User profile and settings API

**Status:** Proposed — awaiting approval
**Date:** 2026-11-30
**Repository:** `sprout-trace-api`
**Scope:** backend half of frontend WP-63. Add a `UserSettings` model and
`GET /users/me`, `PATCH /users/me`, `PATCH /users/me/settings`. Additive
migration only. No password or email mutation endpoints, no seeding.

---

## 1. Why this phase exists

WP-63 was deferred because the API has no profile or preference endpoints. The
frontend settings page is a shell: profile save is a no-op, notification switches
are disabled, and appearance preferences are static text. `AuthUser` is derived
from the Firebase token only, and nothing beyond `name`/`email` is persisted.

The `User` model already stores `name`, `email`, and `telephone`, and the auth
guard keeps `name`/`email` in sync from the verified token on every request. What
is missing is:

- an endpoint to read the current user's profile;
- an endpoint to update `name` and `telephone`;
- storage and endpoints for notification and appearance preferences.

Password and email changes stay with Firebase. The frontend uses
`reauthenticateWithCredential` + `updatePassword` and `verifyBeforeUpdateEmail`;
the guard already re-syncs `email` from the next verified token, so no backend
endpoint is needed. An Admin SDK password reset would bypass re-authentication
and is intentionally excluded.

---

## 2. Decisions

| # | Decision | Rationale |
|---|---|---|
| D1 | Separate 1:1 `UserSettings` model | Keeps identity data stable, groups preferences, and allows defaults without backfilling existing users. |
| D2 | Lazy creation: reads return defaults, first PATCH upserts | No migration backfill and no write side effects on GET. |
| D3 | Constrained strings instead of Prisma enums | Matches the values the frontend already uses (`en`/`es`, `light`/`dark`/`system`, `metric`/`imperial`) with no mapping and no `/metadata/enums` churn. Validation uses `@IsIn`. |
| D4 | `email` is read-only here | Firebase owns it; the auth guard syncs it. |
| D5 | No password endpoint | Re-authentication belongs to the client SDK; Admin SDK password writes would be a security regression. |
| D6 | Three routes only | `GET /users/me`, `PATCH /users/me`, `PATCH /users/me/settings`. Settings are embedded in the profile response, so no separate GET is needed. |

---

## 3. Contract delta

```text
GET   /users/me
PATCH /users/me
PATCH /users/me/settings
```

```jsonc
// GET /users/me -> 200
{
  "id": "uuid",
  "name": "Jane",
  "email": "jane@example.com",
  "telephone": null,
  "settings": {
    "emailNotifications": true,
    "pushNotifications": false,
    "language": "en",
    "theme": "system",
    "unitSystem": "metric"
  }
}
```

| Route | Body | Rules |
|---|---|---|
| `PATCH /users/me` | `{ name?, telephone? }` | `name` trimmed, 1–120 chars; `telephone` up to 32 chars, `null` clears |
| `PATCH /users/me/settings` | any subset of the five settings | booleans validated; `language` ∈ `en,es`; `theme` ∈ `light,dark,system`; `unitSystem` ∈ `metric,imperial` |

- All routes require the Firebase bearer token and are scoped by the current user.
- Unknown body fields are stripped by the global whitelist pipe.
- Invalid values return `400` through the existing validation envelope.
- PATCH responses return the same shape as `GET /users/me` (settings PATCH returns
  the settings object only).

---

## 4. Workstream A — schema and migration

### A1. `prisma/schema.prisma`

```prisma
model User {
  // ...
  settings   UserSettings?
}

model UserSettings {
  id                 String   @id @default(uuid())
  userId             String   @unique
  emailNotifications Boolean  @default(true)
  pushNotifications  Boolean  @default(false)
  language           String   @default("en")
  theme              String   @default("system")
  unitSystem         String   @default("metric")
  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt
  user               User     @relation(fields: [userId], references: [id], onDelete: Cascade)
}
```

`userId @unique` already provides the lookup index; do not add a duplicate
`@@index`.

### A2. Migration

```powershell
node ./node_modules/prisma/build/index.js migrate dev --name phase11_user_settings
```

Expected shape: `CREATE TABLE "UserSettings"`, a unique index on `userId`, and a
cascading foreign key to `User`. No backfill is required because missing rows are
treated as defaults. Apply with `migrate deploy` per `docs/OPERATIONS.md`.

---

## 5. Workstream B — repository and service

### B1. `src/users/interfaces/user.repository.interface.ts`

```ts
findByIdWithSettings(id: string): Promise<UserWithSettings | null>
updateProfile(id: string, data: { name?: string | null; telephone?: string | null }): Promise<User>
findSettings(userId: string): Promise<UserSettings | null>
upsertSettings(userId: string, data: Partial<UserSettingsInput>): Promise<UserSettings>
```

`UserWithSettings` is a local type (`User & { settings: UserSettings | null }`)
added to `src/users/repository/user.repository.types.ts`, following the pattern
used by `plants.repository.types.ts`.

### B2. `src/users/repository/user.repository.ts`

- `findByIdWithSettings`: `findUnique({ where: { id }, include: { settings: true } })`.
- `updateProfile`: `update({ where: { id }, data })`; only pass keys that were
  provided so partial updates stay partial.
- `findSettings`: `findUnique({ where: { userId } })`.
- `upsertSettings`: `upsert({ where: { userId }, create: { userId, ...data }, update: data })`.
  The unique `userId` makes this race-safe.

All queries are keyed by the authenticated user's `id`; there is no
client-supplied user ID anywhere.

### B3. `src/users/user.service.ts`

```ts
getProfile(userId: string): Promise<UserProfileResponseDTO>
updateProfile(userId: string, dto: UpdateProfileDTO): Promise<UserProfileResponseDTO>
updateSettings(userId: string, dto: UpdateUserSettingsDTO): Promise<UserSettingsDTO>
```

- `getProfile`: load with settings; throw `NotFoundException('User not found')`
  if missing; map a null settings row to defaults via
  `UserSettingsDTO.fromEntity(null)`.
- `updateProfile`: normalize `name` (trim; reject empty with `400` via DTO) and
  `telephone` (trim; empty string → `null`), update, then return the full profile
  with the existing settings.
- `updateSettings`: `upsertSettings`, then map to `UserSettingsDTO`.

Add a private `toProfileResponse(user, settings)` helper so all three methods
return a consistent shape.

---

## 6. Workstream C — controller and DTOs

### C1. New `src/users/users.controller.ts`

```ts
@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  @Get('me')          getMe(@CurrentUser() user: CurrentUserContext)
  @Patch('me')        updateMe(@CurrentUser() user, @Body() dto: UpdateProfileDTO)
  @Patch('me/settings') updateSettings(@CurrentUser() user, @Body() dto: UpdateUserSettingsDTO)
}
```

Register it in `UserModule` via `controllers: [UsersController]`.

### C2. DTOs in `src/users/dto/`

`update-profile.dto.ts`

```ts
@IsOptional() @IsString() @MinLength(1) @MaxLength(120) name?: string
@IsOptional() @IsString() @MaxLength(32)  telephone?: string | null
```

`name` cannot be cleared; `telephone: null` clears the phone number.

`update-user-settings.dto.ts`

```ts
@IsOptional() @IsBoolean() emailNotifications?: boolean
@IsOptional() @IsBoolean() pushNotifications?: boolean
@IsOptional() @IsIn(['en', 'es'])                    language?: string
@IsOptional() @IsIn(['light', 'dark', 'system'])     theme?: string
@IsOptional() @IsIn(['metric', 'imperial'])          unitSystem?: string
```

`user-settings.dto.ts` — response mapper with defaults:

```ts
static fromEntity(entity: UserSettings | null): UserSettingsDTO {
  return {
    emailNotifications: entity?.emailNotifications ?? true,
    pushNotifications: entity?.pushNotifications ?? false,
    language: entity?.language ?? 'en',
    theme: entity?.theme ?? 'system',
    unitSystem: entity?.unitSystem ?? 'metric',
  }
}
```

`user-profile-response.dto.ts` — `{ id, name, email, telephone, settings }` with
`@ApiProperty` annotations for Swagger.

---

## 7. Workstream D — tests

### D1. DTO specs

- profile: accepts name/telephone, rejects non-strings, enforces max length;
- settings: accepts each valid value, rejects `language: 'fr'`,
  `theme: 'blue'`, `unitSystem: 'si'`, and non-boolean switches;
- empty PATCH body is valid (no-op).

### D2. Repository spec

- `findByIdWithSettings` includes the settings relation;
- `updateProfile` sends only provided keys;
- `upsertSettings` uses the `userId` unique key and merges on update.

### D3. Service spec

| Case | Expectation |
|---|---|
| `getProfile` with no settings row | returns defaults, no write |
| `getProfile` with a settings row | returns stored values |
| `getProfile` for a missing user | `NotFoundException` |
| `updateProfile` trims name and maps empty telephone to `null` | persisted values returned |
| `updateSettings` partial body | other fields preserved by the upsert |
| `updateSettings` first write | creates the row with defaults for omitted fields |

### D4. Controller spec

Each route forwards `user.id` and the DTO unchanged (mirrors
`plants.controller.spec.ts`).

### D5. E2E

- `GET /users/me` → `200` with profile and default settings.
- `PATCH /users/me` `{ name: 'New' }` → `200`, `prisma.user.update` called with
  only `name`.
- `PATCH /users/me/settings` `{ theme: 'dark' }` → `200`, `userSettings.upsert`
  called with `update: { theme: 'dark' }`.
- `PATCH /users/me/settings` `{ theme: 'blue' }` → `400`.
- `GET /users/me` without a token → `401`.

The e2e Prisma mock needs a `userSettings` entry (`findUnique`, `upsert`), and
the `user` fixture should include `settings: null` so the default path is
exercised.

---

## 8. Workstream E — documentation

| File | Change |
|---|---|
| `docs/PHASE_11_PLAN.md` | Add this plan. |
| `docs/PHASE_11_RESULTS.md` | Add after implementation with verification counts. |
| `docs/PROJECT_MAP.md` | Add the `UserSettings` model and the three `/users` routes. |
| `docs/REFACTORING_WORK_PLAN.md` | Mark Phase 11 proposed/complete as appropriate. |
| `README.md` | No change expected (no new env vars). |

### Cross-repo note (frontend repository)

After this ships, the frontend phase is:

1. add `UserSettings` types and a `useUserSettings` query plus mutations;
2. wire the profile and notification forms and enable their Save buttons;
3. hydrate `language`, `theme`, and `unitSystem` from the server on login,
   keeping `localStorage` as a fast-path cache with the server as source of truth;
4. leave the security tab on the Firebase client SDK
   (`reauthenticateWithCredential`, `updatePassword`, `verifyBeforeUpdateEmail`);
5. remove known gap 3 from `docs/API_CONTRACT.md` and close WP-63.

---

## 9. Verification

```powershell
node ./node_modules/typescript/bin/tsc --noEmit -p tsconfig.json
node ./node_modules/jest/bin/jest.js
node ./node_modules/jest/bin/jest.js --config ./test/jest-e2e.json
node ./node_modules/eslint/bin/eslint.js "{src,apps,libs,test,scripts}/**/*.ts"
node ./node_modules/@nestjs/cli/bin/nest.js build
node ./node_modules/prisma/build/index.js validate
node ./node_modules/prisma/build/index.js migrate status
```

Manual check on a disposable/staging database:

1. `GET /users/me` returns defaults for a user with no settings row.
2. `PATCH /users/me/settings` persists each field; a second GET reflects it.
3. `PATCH /users/me` updates `name` and clears `telephone` with `null`.
4. Invalid `theme`, `language`, or `unitSystem` returns `400`.
5. A second user's request never sees or mutates the first user's settings.

---

## 10. Commit sequence

1. `feat(users): add profile and settings endpoints` — schema, migration,
   repository, service, controller, DTOs.
2. `test(users): cover profile and settings contracts` — unit and e2e tests.
3. `docs: add Phase 11 plan and results` — docs updates.

---

## 11. Out of scope

- Password, email, MFA, or session management (Firebase-owned).
- Avatar upload (the `avatars` media folder exists, but there is no column).
- Notification delivery, email sending, or push registration.
- Per-user localization of stored data, time zones, or date formats.
- Admin/user-management endpoints or RBAC.

---

## 12. Risks and rollback

| Risk | Mitigation |
|---|---|
| Settings row missing for existing users | Reads return defaults; the first PATCH upserts (D1/D2). |
| `localStorage` and server disagree on language/theme | Server wins on login; `localStorage` is only a cache. Documented in the cross-repo note. |
| Enum-like strings drift from the frontend | `@IsIn` lists are the contract; invalid values fail fast with `400`. |
| Firebase email change not reflected | The auth guard already re-syncs `email` from each verified token. |
| Partial update overwrites unrelated fields | Upsert uses `data` only, and profile updates pass provided keys only. |
| Migration rollback | The table is additive; dropping it is safe. Export settings first if they matter. |
