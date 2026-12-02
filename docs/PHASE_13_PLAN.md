# Phase 13 Plan — API follow-ups and contract gaps

**Status:** Approved — staged implementation 13A → 13B → 13C
**Date:** 2026-12-02
**Repository:** `sprout-trace-api`
**Baseline:** `7498f85` (`feature/open-code-refactors`)
**Companion:** frontend `docs/FOLLOWUPS_PLAN.md`

---

## 0. Approved amendments and staging

Validated against the API code at `67469e2`. The gap inventory is accurate, with
these corrections:

- **BE-13.3 stays additive.** Add `plantCount` and `plantsPreview` while keeping
  the full `plants` array until the frontend ships WP-83. Replacing `plants` with
  a preview would silently truncate the current list, CSV, and print reports.
  The bounded-only payload is a later coordinated change.
- **BE-13.4 is extended.** `monthlyHarvests` also returns `yieldTotal`, and
  `upcomingPlants` also returns `strainName`; both are displayed today.
  `upcomingPlants` excludes `HARVESTED` plants and uses UTC day boundaries.
  Monthly bucketing may select only date/yield columns; it must not load full
  harvest entities.
- **BE-13.5 clarifies filters.** The plant growth-log route supports `type`,
  `from`, and `to`, and keeps the current timeline semantics (plant logs plus
  harvest-wide logs). Harvest timeline supports `from`/`to` in addition to
  paging.
- **BE-13.6 defines per-item codes.** Use `NOT_FOUND`, `HAS_ACTIVE_PLANTS`,
  `HAS_ACTIVE_DEPENDENTS`, and `DELETE_FAILED`; all-failed batches still return
  `200` with per-item results.
- **BE-13.7 includes bootstrap work.** The integration suite must initialize
  Firebase Admin for the emulator and add a disposable-database guard that
  rejects non-local hosts. `docker-compose.yml` currently provides only
  PostgreSQL.
- **BE-13.8 uses the current baseline.** `npm audit` reports 76 total
  vulnerabilities (2 low, 34 moderate, 35 high, 5 critical), not the Phase 8
  count of 74.

Implementation stages:

| Stage | Items | Commit boundary |
| --- | --- | --- |
| 13A | BE-13.1, BE-13.2, BE-13.3 | Contract completeness |
| 13B | BE-13.4, BE-13.5, BE-13.6 | Read and batch endpoints |
| 13C | BE-13.7, BE-13.9, BE-13.8 | Integration, CI, dependencies |

Phase 14 remains a preview only and is not approved.

---

## 1. Purpose

Close the remaining API-side gaps documented in the frontend contract and the
backend results docs. The work is additive: no breaking changes to existing
routes, no destructive migrations, and no production data backfill.

The plan is split so the low-risk contract fixes can ship before the larger read
and batch work.

### Goals

- Complete the response shapes the frontend already works around.
- Remove the dashboard's fan-out of list requests.
- Give detail tabs dedicated, paginated sub-resources.
- Replace sequential client-side batch deletes with one endpoint per resource.
- Add a real integration test path and a dependency-upgrade baseline.
- Leave retention/hard delete as a separate, explicitly approved phase.

### Non-goals

- `/api/v2`, version negotiation, or a compatibility layer.
- Email, password, or MFA changes (Firebase owns them).
- Demo seeding or a production backfill (both need explicit approval).
- Hard-delete retention, restore, and orphaned Cloudinary cleanup (Phase 14).
- New product features such as harvest photos or a harvest timeline UI.

---

## 2. Gap inventory

| ID | Gap | Source | Priority | Effort |
| --- | --- | --- | --- | --- |
| BE-13.1 | Plant create/update responses omit `motherPlantId`/`motherPlantCode` | API contract gap 3 | P1 | S |
| BE-13.2 | Seed responses omit `dateAdded` | API contract gap 4 | P1 | XS |
| BE-13.3 | `GET /harvests` embeds every active plant | API contract gap 5 | P1 | M |
| BE-13.4 | No dashboard summary endpoint | API contract gap 2 | P2 | M |
| BE-13.5 | Detail tabs refetch the full detail payload | API contract gap 6 | P2 | M |
| BE-13.6 | No batch/bulk endpoints | API contract gap 7 | P2 | M |
| BE-13.7 | Live Firebase/PostgreSQL integration E2E is unrun | Phase 5/8 deferred items | P2 | M |
| BE-13.8 | Dependency audit has unresolved high/critical findings | Phase 8 deferred items | P2 | M–L |
| BE-13.9 | CI workflow watches `main` but the default branch is `master` | Operational check | P3 | XS |
| BE-14 | No hard-delete retention, restore, or orphan cleanup | Phase 12 out of scope | P3 | L–XL |

Effort scale: `XS` < 2 h · `S` < 1 day · `M` 1–2 days · `L` 2–4 days · `XL` > 4 days.

---

## 3. Work items

### BE-13.1 · Complete the plant response with mother fields

**Contract:** add to the plant response used by list, create, and update:

```json
{
  "motherPlantId": "uuid | null",
  "motherPlantCode": "PL-000123 | null"
}
```

**Implementation**

- Reuse the existing `PlantDetailsDTO` mapping logic in the shared `PlantDTO`
  factory.
- Ensure the list/create/update repository includes the `motherPlant` relation
  (select `id`, `code` only).
- Keep the fields optional in the DTO so older clients are unaffected.

**Acceptance**

- `POST /plants`, `PATCH /plants/:id`, `GET /plants`, and `GET /plants/:id`
  return both fields.
- `SEED` plants return `null`/omitted; `CLONE` plants return the mother.
- The frontend can remove its post-create/update detail refetch.

---

### BE-13.2 · Return the user-entered `dateAdded` for seeds

**Contract:** add `dateAdded` (ISO date string) to seed list, detail, create, and
update responses.

**Implementation**

- Add the field to `SeedItemDTO`/`SeedDTO` and map from `Seed.dateAdded`.
- Do not change request validation; create already requires `dateAdded`.

**Acceptance**

- Seed responses include `dateAdded` and `createdAt`.
- The frontend can drop its `createdAt` display fallback.

---

### BE-13.3 · Add a bounded harvest plant preview

**Contract:** add a preview and a count to `GET /harvests`:

```json
{
  "id": "uuid",
  "code": "HV-000001",
  "plantCount": 42,
  "plantsPreview": [
    { "id": "uuid", "code": "PL-000001", "status": "FLOWERING" }
  ],
  "plants": []
}
```

**Rules**

- `plantCount` is the number of active plants in the harvest.
- `plantsPreview` returns at most 5 plants, ordered by `code`.
- Keep the full `plants` array unchanged in this phase. It is the compatibility
  path for the current frontend list, CSV, and print reports; replacing it with
  the preview would silently truncate them.
- The frontend adopts `plantCount`/`plantsPreview` in WP-83. A later coordinated
  release can stop returning the full `plants` array.
- Do not change `GET /harvests/:id`; detail keeps its paginated `plants` array
  and `plantsPagination`.

**Acceptance**

- A harvest with 100 plants returns `plantCount: 100`, at most 5 previews, and
  the unchanged full `plants` array.
- Existing clients that read `plants` see no behavior change.
- The frontend can render the summary and stop rendering the full list.

---

### BE-13.4 · Add `GET /dashboard/summary`

**Contract**

```text
GET /dashboard/summary?months=6&upcomingLimit=5
```

```json
{
  "counts": {
    "strains": 12,
    "seeds": 30,
    "plants": 40,
    "harvests": 8,
    "readyToHarvest": 3,
    "completedHarvests": 5
  },
  "plantStatusCounts": {
    "SEEDLING": 1,
    "VEGETATIVE": 20,
    "FLOWERING": 10,
    "READY_TO_HARVEST": 3,
    "HARVESTED": 6
  },
  "monthlyHarvests": [
    { "month": "2026-07", "count": 2, "yieldTotal": 120.5 }
  ],
  "upcomingPlants": [
    {
      "id": "uuid",
      "code": "PL-000123",
      "status": "FLOWERING",
      "strainName": "Blue Dream",
      "expectedHarvestDate": "2026-12-10"
    }
  ]
}
```

**Rules**

- `months` is 1–24 (default 6); `upcomingLimit` is 1–20 (default 5).
- Counts are user-scoped and exclude soft-deleted rows.
- `monthlyHarvests` groups active, completed harvests by `endDate` (fallback
  `startDate`) in UTC, returns every month in the window including zeroes, and
  sums `totalYield` per bucket.
- `upcomingPlants` returns active, non-`HARVESTED` plants with
  `expectedHarvestDate` on or after the current UTC day, ordered by date
  ascending, then code.
- Use count/groupBy queries for totals. Monthly bucketing selects only the date
  and yield columns; do not load full harvest entities.

**Acceptance**

- One authenticated request replaces the dashboard's current fan-out.
- The response is stable for a user with no data (zero counts and empty arrays).
- Repository/service tests cover user scoping and month bucketing.

---

### BE-13.5 · Add dedicated detail sub-resources

**Contract**

| Route | Response |
| --- | --- |
| `GET /plants/:id/growth-logs?page&limit&type&from&to` | `{ data, pagination }` |
| `GET /harvests/:id/plants?page&limit` | `{ data, pagination }` |
| `GET /harvests/:id/timeline?page&limit&from&to` | `{ data, pagination }` |

**Rules**

- Mirror the existing `GET /harvests/:id/growth-logs` pagination and filter
  shape.
- The plant route keeps the current timeline semantics: it returns the plant's
  own logs plus harvest-wide logs. Add the `type` filter to the timeline query.
- The harvest timeline route supports the existing date-range filters in
  addition to paging.
- Reuse the detail repository filters so results match the embedded arrays.
- Keep the existing detail endpoints unchanged; this is additive.
- After the frontend adopts the sub-resources, a later release can stop
  embedding logs/plants/timeline by default.

**Acceptance**

- Each route returns only the requested collection and pagination metadata.
- Cross-tenant IDs return `404`.
- Detail header data can be fetched once while tabs page independently.

---

### BE-13.6 · Add batch soft-delete endpoints

**Contract**

```text
POST /plants/batch-delete
POST /seeds/batch-delete
POST /strains/batch-delete
POST /harvests/batch-delete
```

Request:

```json
{ "ids": ["uuid", "uuid"] }
```

Response `200`:

```json
{
  "deleted": ["uuid"],
  "failed": [
    { "id": "uuid", "code": "HAS_ACTIVE_PLANTS", "message": "Harvest has active plants" }
  ]
}
```

**Rules**

- `ids` is 1–100 UUIDs; duplicates are collapsed.
- Process each item with the same rules as the single `DELETE` route.
- Return per-item results; one failure does not abort the rest. This preserves
  the frontend's current partial-success behavior. An all-failed batch still
  returns `200`.
- Scope every lookup by `userId`; a foreign ID is a failed item, never a
  cross-tenant write.
- Use stable codes: `NOT_FOUND`, `HAS_ACTIVE_PLANTS`,
  `HAS_ACTIVE_DEPENDENTS`, and `DELETE_FAILED`.
- Keep the single-record `DELETE` routes unchanged.

**Acceptance**

- A mixed batch reports both deleted and failed items.
- Already-deleted and foreign IDs are reported as `NOT_FOUND`, not 500s.
- Seed/strain/harvest dependency failures use the stable codes above.

---

### BE-13.7 · Add an opt-in live integration suite

**Scope**

- Use the existing `docker-compose.yml` PostgreSQL service plus the Firebase Auth
  emulator.
- Gate the suite behind `RUN_INTEGRATION=true` and a dedicated
  `DATABASE_URL`; never point it at the shared Neon database.
- Initialize Firebase Admin for the emulator, since production initialization
  currently lives in `main.ts` rather than `AppModule`.
- Add `npm run test:integration` and a separate CI job.
- Cover auth guard behavior, ownership, CRUD, soft delete, account deletion,
  batch delete, and the dashboard summary.

**Acceptance**

- The default `npm test` remains fast and mocked.
- The integration suite can run locally and in a separate CI job.
- The suite fails before connecting if the database host is not local or the
  `RUN_INTEGRATION` flag is missing.

---

### BE-13.8 · Upgrade dependencies and record the audit baseline

**Scope**

- Record the current `npm audit` baseline: 76 total (2 low, 34 moderate, 35 high,
  5 critical).
- Upgrade in small batches: Nest core, Prisma, Firebase Admin, validation and
  test tooling.
- Keep `tsc`, unit, E2E, lint, and build green after each batch.
- Document breaking changes and any deferred advisory.

**Acceptance**

- No high/critical advisory remains without a documented, time-bound exception.
- `package.json`/`package-lock.json` change only where a major or direct upgrade
  requires it; record any config change.

---

### BE-13.9 · Fix the CI branch trigger

Change `.github/workflows/ci.yml` from `branches: [main]` to `branches:
[master]` (or list both). This makes pushes to the default branch run the same
checks as pull requests.

---

## 4. Backward compatibility and rollout

- Response additions (BE-13.1, BE-13.2) are additive.
- BE-13.3 keeps `plants` as a preview alias for one release.
- BE-13.4 and BE-13.6 are new routes; the frontend keeps its current path until
  the new route is deployed and verified.
- BE-13.5 is additive; existing detail endpoints remain the fallback.
- No schema changes are expected. If BE-13.4 needs a new index for monthly
  grouping, add a reviewed, additive index migration in its own PR.

Recommended order:

1. BE-13.1, BE-13.2 (small contract fixes).
2. BE-13.3.
3. BE-13.4 and BE-13.5.
4. BE-13.6.
5. BE-13.7, BE-13.8, BE-13.9.

---

## 5. Verification

| Check | Required |
| --- | --- |
| `tsc --noEmit` | pass |
| `jest --runInBand` | pass, new unit tests per item |
| `jest --config ./test/jest-e2e.json --runInBand` | pass, new route coverage |
| `eslint` | 0 errors |
| `nest build` | pass |
| `prisma validate` | pass |
| `prisma migrate status` | unchanged unless an index migration is added |
| Integration suite | pass locally (BE-13.7) |
| `npm audit` | recorded; no unexplained high/critical |

---

## 6. Phase 14 preview — retention, restore, and cleanup

Not part of Phase 13. Requires product and security decisions before any code:

- Retention window before hard delete (for example 30 days).
- Whether hard delete removes rows or keeps anonymized aggregates.
- Restore window and who can trigger it (ops only vs support tooling).
- Orphaned Cloudinary cleanup beyond plant-referenced assets.
- Audit logging and a scheduled job owner.

The current `DELETE /users/me` behavior (soft delete, anonymize, best-effort
external cleanup) stays unchanged until Phase 14 is approved.

---

## 7. Decisions required

| # | Decision | Recommendation |
| --- | --- | --- |
| 1 | Harvest list plants | `plantCount` + 5-item preview, keep `plants` alias for one release |
| 2 | Dashboard month basis | Group completed harvests by `endDate`, fallback `startDate`, UTC |
| 3 | Batch semantics | Per-item results, partial success, max 100 IDs |
| 4 | Detail sub-resources | Add the three routes; do not change existing detail responses yet |
| 5 | Integration suite | Opt-in local + separate CI job; never target the shared database |
| 6 | Retention policy | Defer to Phase 14; needs a product decision |

---

## 8. References

- `docs/PHASE_12_RESULTS.md` — account deletion and its out-of-scope list.
- `docs/PHASE_8_RESULTS.md` — deferred integration/dependency items.
- Frontend `docs/API_CONTRACT.md` §Known Gaps and Follow-ups.
- Frontend `docs/FOLLOWUPS_PLAN.md` — matching frontend work packages.
