# Phase 11 Results — User profile and settings API

**Status:** Completed and verified
**Date:** 2026-11-30
**Scope:** backend half of frontend WP-63. Added a 1:1 `UserSettings` model and
`GET /users/me`, `PATCH /users/me`, `PATCH /users/me/settings`. Changed the auth
guard so a user-edited name is not overwritten. Additive migration only; no
seeding, no password/email mutation endpoints, and no provider switch.

---

## 1. API contract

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
| `PATCH /users/me` | `{ name?, telephone? }` | `name` trimmed, 1–120 chars, cannot be `null` or whitespace only; `telephone` up to 32 chars, `null` clears |
| `PATCH /users/me/settings` | any subset of the five settings | booleans validated; `language` ∈ `en,es`; `theme` ∈ `light,dark,system`; `unitSystem` ∈ `metric,imperial`; `null` is rejected |

- All routes require the Firebase bearer token and are scoped by the current user.
- Unknown body fields are stripped by the global whitelist pipe.
- Invalid values return `400` through the existing validation envelope.
- `PATCH /users/me` returns the full profile shape; the settings PATCH returns
  the settings object only.
- An empty `PATCH /users/me` body is a valid no-op and does not write.

---

## 2. Implementation

### Schema and migration

- Added `User.settings UserSettings?`.
- Added `UserSettings` with a unique `userId`, five preference columns, and a
  cascading foreign key to `User`.
- Added the additive migration
  `prisma/migrations/20261130130000_phase11_user_settings/migration.sql`.
- Applied with `prisma migrate deploy`; no backfill and no `db push`.
- Regenerated the Prisma client with `prisma generate`.

### Repository

- `findByIdWithSettings` includes the settings relation.
- `updateProfile` forwards only the supplied profile keys.
- `findSettings` reads by the unique `userId`.
- `upsertSettings` uses the unique `userId`; the create branch supplies defaults
  for omitted fields.
- `upsertByExternalId` no longer writes `name` on its update branch, so a race
  cannot overwrite a stored profile name.

### Auth name seeding

`UserService.resolveFromExternalIdentity` now:

- preserves an existing non-empty `name`;
- seeds `name` from the verified token once when the stored value is missing;
- keeps syncing `email` from the verified token;
- still creates a first-login user with the token name.

This is what makes `PATCH /users/me` names survive subsequent requests.

### Service and DTOs

- `getProfile` returns stored settings, or defaults when the row is missing.
- `updateProfile` trims `name`, maps an empty `telephone` to `null`, and skips
  the Prisma write when no profile keys are supplied.
- `updateSettings` forwards only the keys present in the body.
- `UpdateProfileDTO` and `UpdateUserSettingsDTO` use
  `@ValidateIf(... !== undefined)` so `null` is rejected instead of being skipped
  by `@IsOptional()`.
- `UserSettingsDTO.fromEntity(null)` supplies the defaults.
- `UserProfileResponseDTO` is the shared profile response shape.

### Tests

- DTO specs for trimming, null/whitespace rejection, max length, enum values,
  non-boolean switches, and empty bodies.
- Repository specs for the settings relation, partial profile updates, clearing
  the telephone, and the settings upsert.
- Service specs for defaults, stored settings, missing users, empty updates,
  partial settings updates, name preservation, and one-time name seeding.
- Controller specs for all three routes.
- E2E tests for the profile defaults, name persistence across requests, null and
  whitespace rejection, settings updates, invalid values, and `401` without a
  token.

---

## 3. Verification

Commands were run from the repository root on 2026-11-30.

| Check | Result |
|---|---|
| `tsc --noEmit -p tsconfig.json` | passed |
| `jest --runInBand` | 38/38 suites, 270/270 tests passed |
| `jest --config ./test/jest-e2e.json --runInBand` | 1/1 suite, 18/18 tests passed |
| `eslint "{src,apps,libs,test,scripts}/**/*.ts"` | 0 errors, 1 pre-existing `sonarjs/no-duplicate-string` warning |
| `nest build` | passed |
| `prisma validate` | schema valid |
| `prisma generate` | client regenerated |
| `prisma migrate status` | 14 migrations; `Database schema is up to date!` |
| Demo seed | not run |

The E2E health failure log is expected: the suite deliberately exercises the
`503` readiness path.

---

## 4. Operational notes

- The migration is additive. Existing users have no `UserSettings` row and read
  defaults; the first settings PATCH creates the row.
- Dropping `UserSettings` is safe if the preferences are not needed.
- No Cloudinary, email, password, or notification-delivery behavior changed.
- Concurrent first settings writes can theoretically raise `P2002`; the unique
  `userId` prevents duplicate rows, and the rare retry is left to the caller.

---

## 5. Remaining frontend work

The backend blocker is closed. The frontend follow-up remains in the frontend
repository:

1. Add `UserSettings` types and a `useUserSettings` query plus mutations.
2. Wire the profile and notification forms and enable their Save buttons.
3. Hydrate `language`, `theme`, and `unitSystem` from the server on login,
   keeping `localStorage` as a fast-path cache with the server as source of truth.
4. Leave the security tab on the Firebase client SDK
   (`reauthenticateWithCredential`, `updatePassword`, `verifyBeforeUpdateEmail`).
5. Remove known gap 3 from `docs/API_CONTRACT.md` and close WP-63.

---

## 6. Changed files

- `prisma/schema.prisma`
- `prisma/migrations/20261130130000_phase11_user_settings/migration.sql`
- `src/users/interfaces/user.repository.interface.ts`
- `src/users/repository/user.repository.ts`
- `src/users/repository/user.repository.types.ts`
- `src/users/repository/user.repository.spec.ts`
- `src/users/user.service.ts`
- `src/users/user.service.spec.ts`
- `src/users/users.controller.ts`
- `src/users/users.controller.spec.ts`
- `src/users/user.module.ts`
- `src/users/dto/update-profile.dto.ts`
- `src/users/dto/update-profile.dto.spec.ts`
- `src/users/dto/update-user-settings.dto.ts`
- `src/users/dto/update-user-settings.dto.spec.ts`
- `src/users/dto/user-settings.dto.ts`
- `src/users/dto/user-profile-response.dto.ts`
- `test/app.e2e-spec.ts`
- `docs/PHASE_11_PLAN.md`
- `docs/PHASE_11_RESULTS.md`
- `docs/PROJECT_MAP.md`
- `docs/REFACTORING_WORK_PLAN.md`
- `docs/OPERATIONS.md`
- `README.md`
- `.opencode/skills/sprout-trace-api/SKILL.md`
