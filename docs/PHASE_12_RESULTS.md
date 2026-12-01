# Phase 12 Results — Account deletion

**Status:** Completed and verified
**Date:** 2026-12-01
**Scope:** backend half of the settings page Danger Zone. Added
`DELETE /users/me`, which soft-deletes and anonymizes the account, deletes the
settings row, removes the user's Cloudinary plant images best-effort, and
deletes the Firebase identity with the Admin SDK. Additive migration only; no
password or email mutation endpoints and no seeding.

---

## 1. API contract

```text
DELETE /users/me
```

| Response | Meaning |
|---|---|
| `204` | Account deleted; no body |
| `401` | Missing bearer token, or `auth_time` missing/older than 300 seconds (`Reauthentication required`) |
| `403` | The account is already inactive (`User disabled`) |

Rules:

- Requires a valid Firebase bearer token.
- Requires a fresh authentication: the token's `auth_time` must be at most five
  minutes old. This forces the client to reauthenticate before a destructive
  action.
- Repeated calls with the same identity return `403`; the preserved
  `externalId` resolves to the inactive row instead of creating a new account.
- Returns no profile; the client signs out after `204`.

### Frontend sequence

1. Show a Danger Zone with explicit confirmation.
2. Reauthenticate with the Firebase client SDK
   (`reauthenticateWithCredential` or `reauthenticateWithPopup`).
3. Call `getIdToken(true)`, then `DELETE /users/me`.
4. On `204`: sign out, clear the React Query cache, and redirect to login.
5. On `401 Reauthentication required`: repeat step 2.
6. On `403`: treat the account as already deleted and sign out.

Do not call Firebase `deleteUser` from the client; the backend owns it.

---

## 2. Implementation

### Schema and migration

- Added nullable `User.deletedAt`.
- Added the additive migration
  `prisma/migrations/20261201120000_phase12_user_deleted_at/migration.sql`.
- Existing rows keep `deletedAt = NULL`; no backfill and no `db push`.
- Regenerated the Prisma client with `prisma generate`.

### Auth context

- `CurrentUserContext` now includes `authTime?: number`.
- `FirebaseAuthGuard` copies the verified token's `auth_time` claim to
  `request.user.authTime`.
- The guard was otherwise unchanged: an inactive user still throws
  `ForbiddenException('User disabled')`.

### Repository

- `findPlantImagePublicIds(userId)` returns every non-null
  `Plant.imagePublicId` for the user, including inactive plants, so cleanup does
  not miss previously soft-deleted images.
- `softDeleteAccount(userId)` runs one transaction:
  - sets `active = false` on the user's plants, seeds, harvests, and strains;
  - deletes the `UserSettings` row;
  - sets the user `active = false`, `deletedAt = now`, and nulls `email`,
    `name`, and `telephone`.

### Service

`UserService.deleteAccount(userId)`:

1. Loads the user; `404 User not found` if missing.
2. Collects the plant image public IDs before the transaction.
3. Runs `softDeleteAccount` in a transaction.
4. Deletes each Cloudinary asset with `Promise.allSettled`; every rejection is
   logged with the user ID and public ID.
5. Deletes the Firebase identity inside its own `try/catch`; a failure is logged
   and does not fail the request.
6. Returns nothing.

The database commit happens before the external calls, so a Cloudinary or
Firebase outage cannot leave the account usable. A failed external cleanup
leaves an inactive account plus a log entry for ops.

### Controller

`DELETE /users/me` checks `authTime` with `assertRecentAuth` and returns `204`.
A missing `authTime` fails closed with `401`.

### Wiring

`UserModule` imports `MediaModule`; `UserService` injects `MediaService` and uses
the existing `MEDIA_PROVIDER`/`CloudinaryProvider` cleanup path.

---

## 3. Tests

- Guard spec: `auth_time` is forwarded to `request.user.authTime`.
- Service specs: full deletion flow, commit-before-cleanup ordering, Cloudinary
  failure logging, Firebase failure logging, and no writes for a missing user.
- Controller specs: fresh auth succeeds, stale auth is rejected, and a missing
  `authTime` fails closed.
- Repository specs: non-null image ID collection and the transaction shape
  across all five models and the user anonymization.
- E2E tests: `401` without a token, stale `auth_time` `401` with no writes,
  success `204` with all side effects, second call `403`, and a new sign-up with
  the same email after deletion.

---

## 4. Verification

Commands were run from the repository root on 2026-12-01.

| Check | Result |
|---|---|
| `tsc --noEmit -p tsconfig.json` | passed |
| `jest --runInBand` | 38/38 suites, 281/281 tests passed |
| `jest --config ./test/jest-e2e.json --runInBand` | 1/1 suite, 23/23 tests passed |
| `eslint "{src,apps,libs,test,scripts}/**/*.ts"` | 0 errors, 1 pre-existing `sonarjs/no-duplicate-string` warning |
| `nest build` | passed |
| `prisma validate` | schema valid |
| `prisma generate` | client regenerated |
| `prisma migrate status` | 15 migrations; `Database schema is up to date!` |
| `prisma migrate diff --from-config-datasource` | empty migration; no drift |
| Demo seed | not run |

The E2E health failure log is expected: the suite deliberately exercises the
`503` readiness path.

---

## 5. Operational notes

- The migration is additive. `User.deletedAt` is nullable and existing rows keep
  `NULL`.
- Deletion is a soft delete. Plants, seeds, harvests, strains, and the user row
  remain in the database with `active = false`; `UserSettings` is deleted.
- `User.email` is nulled in the same transaction, so the unique email no longer
  blocks a future sign-up. The preserved `externalId` still maps the old
  Firebase identity to the inactive row.
- Cloudinary and Firebase cleanup are best-effort after the commit. Failures are
  logged; ops can finish Firebase deletion from the console using the logged
  `externalId`.
- There is no hard-delete retention job and no restore endpoint yet.

---

## 6. Out of scope

- Hard deletion and the retention job.
- Email change, password change, and MFA (Firebase-owned).
- Restoring a deleted account (ops-only via direct database update for now).
- Deleting orphaned Cloudinary assets not referenced by a plant.
- Frontend UI (the handoff is section 1).

---

## 7. Changed files

- `prisma/schema.prisma`
- `prisma/migrations/20261201120000_phase12_user_deleted_at/migration.sql`
- `src/auth/types/auth.type.ts`
- `src/auth/guards/firebase-auth.guard.ts`
- `src/auth/guards/firebase-auth.guard.spec.ts`
- `src/users/interfaces/user.repository.interface.ts`
- `src/users/repository/user.repository.ts`
- `src/users/repository/user.repository.spec.ts`
- `src/users/user.service.ts`
- `src/users/user.service.spec.ts`
- `src/users/users.controller.ts`
- `src/users/users.controller.spec.ts`
- `src/users/user.module.ts`
- `test/app.e2e-spec.ts`
- `docs/PHASE_12_PLAN.md`
- `docs/PHASE_12_RESULTS.md`
- `docs/PROJECT_MAP.md`
- `docs/REFACTORING_WORK_PLAN.md`
- `docs/OPERATIONS.md`
- `README.md`
- `.opencode/skills/sprout-trace-api/SKILL.md`
