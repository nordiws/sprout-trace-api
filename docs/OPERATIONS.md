# Operations - Migrations, constraints, and seeds

Operational runbook for PostgreSQL migrations, Phase 7 constraint validation,
and demo seeding. Keep `DATABASE_URL` in `.env`; never commit it.

---

## 1. Pre-migration checklist

1. Confirm the target database and take a backup.
2. Confirm `.env` contains the intended `DATABASE_URL`.
3. Run the migration status check.
4. Apply only committed migrations.
5. Validate `NOT VALID` constraints.
6. Run the application checks.

---

## 2. Check migration status

```powershell
node ./node_modules/prisma/build/index.js migrate status
```

Expected healthy output:

```text
Database schema is up to date!
```

On Windows, the direct Node command avoids npm script-shell issues where npm may
try to spawn `/bin/bash`.

### Neon and SSL

- Use the pooled connection string from the Neon dashboard and keep it in `.env`.
- Keep TLS enabled. `pg` currently treats `sslmode=require` as `verify-full`; use
  `sslmode=verify-full` explicitly to avoid the driver warning and future
  behavior changes.
- Never disable TLS or commit the connection string.

---

## 3. Apply committed migrations

```powershell
node ./node_modules/prisma/build/index.js migrate deploy
```

Do not use `prisma db push` against staging or production.

After a schema change, regenerate the client so TypeScript sees the new fields:

```powershell
node ./node_modules/prisma/build/index.js generate
```

Phase 10 adds a nullable `Plant.imagePublicId` column. It is additive and needs
no backfill. The phase also deletes replaced and soft-deleted Cloudinary assets;
that deletion is irreversible, and there is no restore endpoint.

Phase 11 adds the `UserSettings` table. It is additive and needs no backfill;
missing rows are served as defaults.

Phase 12 adds the nullable `User.deletedAt` column. It is additive and needs no
backfill. `DELETE /users/me` soft-deletes the account, deletes Cloudinary assets,
and deletes the Firebase identity. The database commit happens first; a failed
external cleanup is logged and leaves an inactive account.

After deployment, run the constraint validation in section 4.

---

## 4. Validate `NOT VALID` constraints

Phase 7 adds range and ordering checks as `NOT VALID` so legacy rows do not block
the migration. They enforce new writes immediately, but existing rows are only
checked when the constraint is validated.

Run the repeatable script:

```powershell
npm run prisma:validate-constraints
```

If npm cannot spawn the script shell on Windows, run the script directly:

```powershell
node ./node_modules/ts-node/dist/bin.js scripts/validate-constraints.ts
```

Equivalent SQL for one constraint:

```sql
ALTER TABLE "Plant" VALIDATE CONSTRAINT "Plant_ph_range";
```

Find remaining unvalidated check constraints:

```sql
SELECT n.nspname AS schema_name,
       c.relname AS table_name,
       con.conname AS constraint_name
FROM pg_constraint con
JOIN pg_class c ON c.oid = con.conrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE con.contype = 'c'
  AND con.convalidated = false
  AND n.nspname = 'public'
ORDER BY c.relname, con.conname;
```

The target is zero rows.

If validation fails, inspect the offending rows, fix or remove the invalid data,
then rerun the script. Do not drop the constraint to make the check pass.

---

## 5. Seed demo data

```powershell
node ./node_modules/prisma/build/index.js db seed
```

`prisma/seed.ts` is idempotent and creates demo users, strains, seeds, harvests,
plants, growth logs, and timeline events.

The seed refuses to run when `NODE_ENV=production` unless
`SEED_DEMO_DATA=true` is set explicitly. Do not seed a shared or production
database without explicit approval.

---

## 6. Application verification

```powershell
node ./node_modules/prisma/build/index.js validate
node ./node_modules/prisma/build/index.js generate
node ./node_modules/eslint/bin/eslint.js "{src,apps,libs,test,scripts}/**/*.ts"
node ./node_modules/jest/bin/jest.js --runInBand
node ./node_modules/jest/bin/jest.js --config ./test/jest-e2e.json --runInBand
node ./node_modules/@nestjs/cli/bin/nest.js build
```

---

## 7. Rollback notes

Phase 6 and Phase 7 are destructive migrations:

- Phase 6 changes column types and removes `NOT NULL` from legacy-compatible
  columns.
- Phase 7 drops `Plant.strainId`, `Seed.germinated`, `Seed.germinationRate`,
  `Seed.flavorProfile`, and `Strain.gennetics`, and adds constraints and a
  growth-log trigger.

A rollback requires a reverse migration and a database backup. Do not attempt a
manual rollback on a live database without a tested reverse migration.

Phase 10 is additive: dropping `Plant.imagePublicId` is safe, but Cloudinary
assets deleted by the cleanup path cannot be restored.

Phase 11 is additive: `UserSettings` has no backfill, and missing rows read as
defaults. Dropping the table is safe if the preferences are not needed.

Phase 12 is additive: `User.deletedAt` is nullable and existing rows keep
`NULL`. Account deletion is a soft delete; the rows remain and no hard-delete
retention job exists yet.

---

## 8. Current verified state

As of 2026-11-30, the Neon database `sprout-trace-prd` has:

- all 15 migrations applied;
- all 26 Phase 7 check constraints validated;
- `prisma migrate status` reporting `Database schema is up to date!`;
- demo seed not run.
