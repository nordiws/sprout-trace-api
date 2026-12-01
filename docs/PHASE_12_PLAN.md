# Phase 12 Plan — Account deletion

**Status:** Implemented and verified — see `docs/PHASE_12_RESULTS.md`
**Date:** 2026-11-30
**Implemented:** 2026-12-01
**Repository:** `sprout-trace-api`
**Depends on:** Phase 11 (`/users/me` and `UserSettings` are in place)
**Scope:** add `DELETE /users/me`, soft-delete and anonymize the account, clean
up Cloudinary assets, and delete the Firebase identity. Additive migration only;
no password or email mutation endpoints and no seeding.

---

## 1. Why this phase exists

The settings page has no account-deletion path, and the API has no endpoint to
delete a user. The original WP-63 note mentioned account deletion, but it was
scoped out of the frontend Phase 6 because the backend could not support it
(frontend decision D18).

The pieces needed are already present:

- every owned model has an `active` flag (`Plant`, `Seed`, `Harvest`, `Strain`);
- `User.active` exists and the auth guard already rejects inactive users with
  `403 User disabled`;
- `firebase-admin` is initialized for token verification, so the same service
  account can delete the Firebase user;
- Phase 10 added `Plant.imagePublicId` and a best-effort `deleteAsset` provider
  method that can clean up the user's images.

What is missing is the endpoint, the anonymization rules, and the ordering
between the database, Cloudinary, and Firebase.

---

## 2. Decisions

| #   | Decision                                                                  | Rationale                                                                                                                                                                                                   |
| --- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | **Soft delete**, not hard delete                                          | Matches the existing `active` pattern, avoids the required-FK graph (`Plant` → `Harvest`/`Seed`, growth-log children), and keeps a recovery window. A retention job can hard-delete later.                  |
| D2  | Add `User.deletedAt DateTime?`                                            | Distinguishes a deleted account from a merely disabled one and gives the future retention job a clock. Additive column.                                                                                     |
| D3  | Anonymize `email`, `name`, `telephone` on delete                          | `User.email` is unique. Keeping it would block a later sign-up with the same address (and leak the old identity). `externalId` is kept so a stale token still resolves to the inactive row and is rejected. |
| D4  | Require a **fresh authentication** (`auth_time` ≤ 5 minutes)              | A stolen or old token must not be able to delete an account. The client reauthenticates and refreshes the ID token before calling.                                                                          |
| D5  | Delete the Firebase user with the Admin SDK **after** the database commit | One server call for the client, and the account is already unusable if Firebase deletion fails. The failure is logged for ops.                                                                              |
| D6  | Delete Cloudinary assets best-effort after the commit                     | Reuses Phase 10's `deleteAsset`. A failed image delete must not roll back the account deletion.                                                                                                             |
| D7  | Delete the `UserSettings` row                                             | Preferences have no value after deletion and are the only cascading relation.                                                                                                                               |
| D8  | `204 No Content`                                                          | Nothing useful to return. A second call hits the guard and returns `403`, which the client treats as already deleted.                                                                                       |
| D9  | No hard-delete/retention job in this phase                                | The backend has no scheduler. Document the follow-up instead of inventing one.                                                                                                                              |

---

## 3. Contract delta

```text
DELETE /users/me
  Authorization: Bearer <id-token with auth_time <= 5 minutes>
  -> 204 No Content

  -> 401 Unauthorized   missing/invalid token, or stale auth_time
                        ("Reauthentication required")
  -> 403 Forbidden      account already deleted/disabled
```

No request body. No response body.

---

## 4. Schema and migration

```prisma
model User {
  // existing fields...
  deletedAt DateTime?
}
```

```sql
-- Additive only.
ALTER TABLE "User" ADD COLUMN "deletedAt" TIMESTAMP(3);
```

No backfill. Existing rows keep `deletedAt = NULL`.

---

## 5. Implementation

### 5.1 Auth freshness

- Extend the request user context with `authTime` (seconds) in
  `src/auth/guards/firebase-auth.guard.ts`, taken from `payload.auth_time`.
- In the delete handler, compare with `Math.floor(Date.now() / 1000)`; if the
  difference exceeds 300 seconds, throw
  `UnauthorizedException('Reauthentication required')`.
- Keep the check in the controller (or a small dedicated guard) so the rest of
  the API is unaffected.

### 5.2 Repository

Add `softDeleteAccount(userId)` to `UserRepository`:

```ts
await this.prisma.$transaction([
  this.prisma.plant.updateMany({
    where: { userId },
    data: { active: false },
  }),
  this.prisma.seed.updateMany({
    where: { userId },
    data: { active: false },
  }),
  this.prisma.harvest.updateMany({
    where: { userId },
    data: { active: false },
  }),
  this.prisma.strain.updateMany({
    where: { userId },
    data: { active: false },
  }),
  this.prisma.userSettings.deleteMany({ where: { userId } }),
  this.prisma.user.update({
    where: { id: userId },
    data: {
      active: false,
      deletedAt: new Date(),
      email: null,
      name: null,
      telephone: null,
    },
  }),
])
```

Also add `findPlantImagePublicIds(userId)` that returns the non-null
`imagePublicId` values for the user's plants (active and inactive) so the
cleanup can run after the commit.

`UserWithSettings` and the profile response are unchanged; the delete path does
not return a profile.

### 5.3 Service

`UserService.deleteAccount(userId)`:

1. Load the user; `404` if missing.
2. Collect the image public IDs.
3. Run `softDeleteAccount` in a transaction.
4. `Promise.allSettled` over `mediaProvider.deleteAsset(publicId)`; log each
   rejection with the user id and public id.
5. Call `admin.auth().deleteUser(user.externalId)` inside its own `try/catch`;
   log a failure and continue.
6. Return nothing.

Order matters: the database commit happens before the external calls, so a
Cloudinary or Firebase outage cannot leave the account active. The trade-off is
that a failed Firebase deletion leaves an orphaned identity; because
`User.active` is already `false`, every API call returns `403`, so the account
is unusable. Ops can finish the Firebase deletion from the console, or a future
retry job can use the logged `externalId`.

### 5.4 Controller

```ts
@Delete('me')
@HttpCode(HttpStatus.NO_CONTENT)
@ApiOperation({ summary: 'Delete the current account' })
async deleteMe(@CurrentUser() user: CurrentUserContext) {
  this.assertRecentAuth(user.authTime)
  await this.userService.deleteAccount(user.id)
}
```

### 5.5 Guard behavior

No change is required: `resolveFromExternalIdentity` already throws
`ForbiddenException('User disabled')` for `active = false`. Because the
`externalId` is preserved, an old token still resolves to the deleted row and is
rejected instead of creating a new account.

---

## 6. Frontend handoff (not implemented in this phase)

The frontend follow-up (a small extension to Phase 6 or a Phase 7 item):

1. Add a **Danger Zone** section to the settings page.
2. Require an explicit confirmation (type the account email or `DELETE`).
3. Reauthenticate:
   - password accounts: `reauthenticateWithCredential`;
   - Google-only accounts: `reauthenticateWithPopup`.
4. Call `getIdToken(true)`, then `DELETE /users/me`.
5. On `204`: sign out, clear the React Query cache, and redirect to the login
   page.
6. On `401 Reauthentication required`: show an inline error and repeat step 3.
7. On `403`: treat the account as already deleted and sign out.

Do not call Firebase `deleteUser` from the client; the backend owns that step.

---

## 7. Tests

| Area                    | Cases                                                                                                                                                                                                                                                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| E2E                     | `DELETE /users/me` without a token → `401`; stale `auth_time` → `401`; success → `204`, user inactive with null identity, children inactive, settings gone, Cloudinary delete called per public id, Firebase delete called; second call → `403`; re-signup with the same email after deletion creates a new active user. |
| Unit — service          | Transaction shape; image cleanup runs for every id; a rejected `deleteAsset` is logged and does not fail the request; a failed `deleteUser` is logged and does not fail the request.                                                                                                                                     |
| Unit — controller/guard | Fresh vs stale `auth_time`; missing `authTime` fails closed.                                                                                                                                                                                                                                                             |
| Regression              | Inactive users stay rejected on every existing endpoint (already covered by the guard).                                                                                                                                                                                                                                  |

Mock `mediaProvider` and `firebase-admin` as the existing E2E suite already does.

---

## 8. Verification

```powershell
node ./node_modules/typescript/bin/tsc --noEmit -p tsconfig.json
node ./node_modules/jest/bin/jest.js
node ./node_modules/jest/bin/jest.js --config ./test/jest-e2e.json --runInBand
node ./node_modules/eslint/bin/eslint.js "{src,apps,libs,test,scripts}/**/*.ts"
node ./node_modules/@nestjs/cli/bin/nest.js build
node ./node_modules/prisma/build/index.js validate
node ./node_modules/prisma/build/index.js migrate status
```

Manual checks:

1. Delete with a fresh token → `204`; the same token now returns `403`.
2. Delete with a token older than 5 minutes → `401` and no data changes.
3. After deletion, sign up again with the same email → a new user is created.
4. Confirm the Cloudinary assets are gone and the Firebase user is gone.

---

## 9. Out of scope

- Hard deletion and the retention job (D9).
- Email change, password change, MFA (Firebase-owned).
- Restoring a deleted account (the data is still present, but there is no
  endpoint; a restore is an ops task).
- Deleting orphaned Cloudinary assets that are not referenced by a plant.
- Frontend UI (section 6 is a handoff, not this phase).

---

## 10. Risks

| Risk                                     | Mitigation                                                                                           |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| A stolen token deletes an account        | `auth_time` ≤ 5 minutes forces a fresh reauthentication.                                             |
| Firebase deletion fails after the commit | The account is already inactive and returns `403`; log the `externalId` for ops.                     |
| Cloudinary deletion fails                | Best-effort and logged; it never rolls back the deletion.                                            |
| Re-signup blocked by the old email       | `email` is nulled in the same transaction.                                                           |
| A stale token recreates the user         | `externalId` is preserved, so the guard finds the inactive row and rejects it.                       |
| Accidental deletion during testing       | Soft delete only; rows can be restored with a direct database update until the retention job exists. |
