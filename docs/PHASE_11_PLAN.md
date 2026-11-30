# Phase 11 Plan — User profile and settings API

**Status:** Implemented and verified — see `docs/PHASE_11_RESULTS.md`
**Date:** 2026-11-30
**Implemented:** 2026-11-30
**Repository:** `sprout-trace-api`
**Scope:** backend half of frontend WP-63. Add a `UserSettings` model and
`GET /users/me`, `PATCH /users/me`, `PATCH /users/me/settings`. Change the auth
guard so a user-edited name is not overwritten on the next request. Additive
migration only. No password or email mutation endpoints, no seeding.

> **Revision note:** the first draft allowed the auth guard to overwrite a
> profile name on every request and relied on `@IsOptional()` for fields that
> must not accept `null`. This revision adds the identity-seeding change,
> explicit null/whitespace handling, a safe migration workflow, and tests for
> both.

---

## 1. Why this phase exists

WP-63 was deferred because the API has no profile or preference endpoints. The
frontend settings page is a shell: profile save is a no-op, notification switches
are disabled, and appearance preferences are static text. `AuthUser` is derived
from the Firebase token only, and nothing beyond `name`/`email` is persisted.

The `User` model already stores `name`, `email`, and `telephone`, and the auth
guard keeps `name`/`email` in sync from the verified token on every request. That
sync is useful for first login, but it currently overwrites a user-edited name
on the next request. The profile endpoint therefore requires a guard change as
well. What is missing is:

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
| D7 | Firebase seeds `name` only when it is missing | The guard may fill a null name on first login, but it must not overwrite a stored profile name. `email` remains token-synced. |
| D8 | `null` is rejected for `name` and settings fields | Only `telephone` and `imagePublicId`-style clearable fields accept `null`. `@IsOptional()` alone is not enough because it also skips `null`. |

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
| `PATCH /users/me` | `{ name?, telephone? }` | `name` trimmed, 1–120 chars, cannot be `null`; `telephone` up to 32 chars, `null` clears |
| `PATCH /users/me/settings` | any subset of the five settings | booleans validated; `language` ∈ `en,es`; `theme` ∈ `light,dark,system`; `unitSystem` ∈ `metric,imperial`; `null` is rejected |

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

Expected shape: `CREATE TABLE "UserSettings"`, a unique index on `userId`, and a
cascading foreign key to `User`. No backfill is required because missing rows are
treated as defaults.

Generate the SQL with `migrate diff` or add it as a committed migration, then
apply it with `migrate deploy` per `docs/OPERATIONS.md`. Do not run
`migrate dev` against the shared Neon database: it can apply the migration
immediately and may require a shadow database.

```powershell
node ./node_modules/prisma/build/index.js migrate deploy
node ./node_modules/prisma/build/index.js generate
```

---

## 5. Workstream B — repository and service

### B1. `src/users/interfaces/user.repository.interface.ts`

```ts
findByIdWithSettings(id: string): Promise<UserWithSettings | null>
updateProfile(id: string, data: { name?: string; telephone?: string | null }): Promise<User>
findSettings(userId: string): Promise<UserSettings | null>
upsertSettings(userId: string, data: Partial<UserSettingsInput>): Promise<UserSettings>
```

`UserWithSettings` is a local type (`User & { settings: UserSettings | null }`)
added to `src/users/repository/user.repository.types.ts`, following the pattern
used by `plants.repository.types.ts`. `UserSettingsInput` is the writable subset
(`emailNotifications`, `pushNotifications`, `language`, `theme`, `unitSystem`);
define it locally or derive it from the Prisma model.

### B2. `src/users/repository/user.repository.ts`

- `findByIdWithSettings`: `findUnique({ where: { id }, include: { settings: true } })`.
- `updateProfile`: `update({ where: { id }, data })`; only pass keys that were
  provided so partial updates stay partial.
- `findSettings`: `findUnique({ where: { userId } })`.
- `upsertSettings`: `upsert({ where: { userId }, create: { userId, ...data }, update: data })`.
  The unique `userId` prevents duplicates. Concurrent first writes can still
  raise `P2002`; catch and retry the upsert, or accept the rare edge case.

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
- `updateProfile`: normalize `name` (trim; reject empty after trimming) and
  `telephone` (trim; empty string → `null`), skip the write when no profile keys
  are supplied, then return the full profile with the existing settings.
- `updateSettings`: `upsertSettings`, then map to `UserSettingsDTO`.

Add a private `toProfileResponse(user, settings)` helper so all three methods
return a consistent shape.

### B4. Auth identity seeding

Change `UserService.resolveFromExternalIdentity` and
`updateIdentityIfNeeded` so the verified token seeds `name` only when the stored
name is missing:

- an existing user with a non-null `name` is not renamed from the token;
- an existing user with `name = null` gets the token name once;
- `email` continues to sync from the verified token;
- a first login still creates the user with the token name.

This preserves `PATCH /users/me` names across subsequent requests. Add a service
test for both the “preserve” and “seed once” cases, plus an E2E check that patches
a name and reads it back with the same token.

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
@ValidateIf((_, value) => value !== undefined)
@Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
@IsString()
@MinLength(1)
@MaxLength(120)
name?: string

@IsOptional()
@Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
@IsString()
@MaxLength(32)
telephone?: string | null
```

`name` cannot be cleared; `null` fails validation. `telephone: null` clears the
phone number, and an empty string is normalized to `null` in the service.

`update-user-settings.dto.ts`

```ts
@ValidateIf((_, value) => value !== undefined)
@IsBoolean()
emailNotifications?: boolean

@ValidateIf((_, value) => value !== undefined)
@IsBoolean()
pushNotifications?: boolean

@ValidateIf((_, value) => value !== undefined)
@IsIn(['en', 'es'])
language?: string

@ValidateIf((_, value) => value !== undefined)
@IsIn(['light', 'dark', 'system'])
theme?: string

@ValidateIf((_, value) => value !== undefined)
@IsIn(['metric', 'imperial'])
unitSystem?: string
```

Use `@ValidateIf(... !== undefined)` rather than `@IsOptional()` for these
fields: `@IsOptional()` skips both `undefined` and `null`, which would let `null`
reach non-nullable Prisma columns and produce a `500`.

An empty `PATCH /users/me` body is a valid no-op; `updateProfile` should skip the
Prisma write when no profile keys are supplied.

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

- profile: accepts name/telephone, rejects non-strings, enforces max length,
  rejects `name: null`, and rejects whitespace-only names after trimming;
- settings: accepts each valid value, rejects `language: 'fr'`,
  `theme: 'blue'`, `unitSystem: 'si'`, non-boolean switches, and `null` for every
  field;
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
| `resolveFromExternalIdentity` with an existing name | stored name is preserved |
| `resolveFromExternalIdentity` with `name = null` | token name is seeded once |
| `updateProfile` with an empty body | no Prisma write |

### D4. Controller spec

Each route forwards `user.id` and the DTO unchanged (mirrors
`plants.controller.spec.ts`).

### D5. E2E

- `GET /users/me` → `200` with profile and default settings.
- `PATCH /users/me` `{ name: 'New' }` → `200`, `prisma.user.update` called with
  only `name`.
- `GET /users/me` after that patch, with the same token, still returns `New`
  (the guard does not overwrite it).
- `PATCH /users/me` `{ name: null }` and `{ name: '   ' }` → `400`.
- `PATCH /users/me/settings` `{ theme: 'dark' }` → `200`, `userSettings.upsert`
  called with `update: { theme: 'dark' }`.
- `PATCH /users/me/settings` `{ theme: 'blue' }` and `{ theme: null }` → `400`.
- `GET /users/me` without a token → `401`.

The e2e Prisma mock needs a `userSettings` entry (`findUnique`, `upsert`), and
the `user` fixture should include `settings: null` so the default path is
exercised. For the name-persistence check, use a mutable user fixture so the
second request's guard sees the value written by the first request.

---

## 8. Workstream E — documentation

| File | Change |
|---|---|
| `docs/PHASE_11_PLAN.md` | This plan. |
| `docs/PHASE_11_RESULTS.md` | Verification counts, implementation notes, and the frontend follow-up. |
| `docs/PROJECT_MAP.md` | Add the `UserSettings` model and the three `/users` routes. |
| `docs/REFACTORING_WORK_PLAN.md` | Mark Phase 11 complete and add the commit sequence. |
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
node ./node_modules/prisma/build/index.js generate
node ./node_modules/prisma/build/index.js migrate status
```

Manual check on a disposable/staging database:

1. `GET /users/me` returns defaults for a user with no settings row.
2. `PATCH /users/me/settings` persists each field; a second GET reflects it.
3. `PATCH /users/me` updates `name` and clears `telephone` with `null`.
4. A second GET with the same token still shows the updated name.
5. Invalid `theme`, `language`, `unitSystem`, or `null` values return `400`.
6. A second user's request never sees or mutates the first user's settings.

---

## 10. Commit sequence

1. `fix(auth): seed user names only when missing` — guard/service behavior and
   tests.
2. `feat(users): add profile and settings endpoints` — schema, migration,
   repository, service, controller, DTOs.
3. `test(users): cover profile and settings contracts` — unit and e2e tests.
4. `docs: add Phase 11 plan and results` — docs updates.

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
| Profile name reverts on the next request | Guard seeds `name` only when missing; a persistence test covers it (D7). |
| `null` reaches a non-nullable column | `@ValidateIf` rejects `null` for name and settings; tests cover it (D8). |
| Partial update overwrites unrelated fields | Upsert uses `data` only, and profile updates pass provided keys only. |
| Concurrent first settings writes | The unique `userId` prevents duplicates; catch a rare `P2002` and retry the upsert if needed. |
| Migration rollback | The table is additive; dropping it is safe. Export settings first if they matter. |
