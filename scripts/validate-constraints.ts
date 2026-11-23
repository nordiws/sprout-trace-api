import 'dotenv/config'
import { Client } from 'pg'

type ConstraintRow = {
  schema_name: string
  table_name: string
  constraint_name: string
}

type CountRow = {
  remaining: number
}

const quoteIdent = (value: string): string => `"${value.replace(/"/g, '""')}"`

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL?.trim()

  if (!connectionString) {
    throw new Error('DATABASE_URL is required')
  }

  const client = new Client({ connectionString })
  await client.connect()

  try {
    const before = await client.query<ConstraintRow>(`
      SELECT n.nspname AS schema_name,
             c.relname AS table_name,
             con.conname AS constraint_name
      FROM pg_constraint con
      JOIN pg_class c ON c.oid = con.conrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE con.contype = 'c'
        AND con.convalidated = false
        AND n.nspname = 'public'
      ORDER BY c.relname, con.conname
    `)

    console.log(
      `Found ${before.rows.length} unvalidated check constraint(s) in public.`,
    )

    const failures: Array<{
      table: string
      constraint: string
      error: string
    }> = []
    let validated = 0

    for (const row of before.rows) {
      const table = `${quoteIdent(row.schema_name)}.${quoteIdent(row.table_name)}`
      const constraint = quoteIdent(row.constraint_name)

      try {
        await client.query(
          `ALTER TABLE ${table} VALIDATE CONSTRAINT ${constraint}`,
        )
        validated += 1
      } catch (error) {
        failures.push({
          table: row.table_name,
          constraint: row.constraint_name,
          error: error instanceof Error ? error.message : String(error),
        })
      }
    }

    const remaining = await client.query<CountRow>(`
      SELECT count(*)::int AS remaining
      FROM pg_constraint con
      JOIN pg_class c ON c.oid = con.conrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE con.contype = 'c'
        AND con.convalidated = false
        AND n.nspname = 'public'
    `)

    const remainingCount = Number(remaining.rows[0]?.remaining ?? 0)

    console.log(
      `Validated: ${validated}; failed: ${failures.length}; remaining: ${remainingCount}`,
    )

    if (failures.length > 0) {
      for (const failure of failures) {
        console.error(
          `${failure.table}.${failure.constraint}: ${failure.error}`,
        )
      }
      process.exitCode = 1
    }
  } finally {
    await client.end()
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
})
