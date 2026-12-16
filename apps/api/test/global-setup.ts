import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import pg from 'pg'
import { TEST_DATABASE_URL } from './database-url'

/**
 * Recria o banco de testes do zero aplicando as migrations versionadas, na ordem.
 * Mesmo SQL que vai para produção: os testes exercitam as constraints reais.
 */
export default async function setup() {
  const dbName = new URL(TEST_DATABASE_URL).pathname.slice(1)
  if (!dbName.includes('test')) {
    throw new Error(
      `Recusado: o banco de testes precisa ter "test" no nome (recebido "${dbName}").`,
    )
  }

  const migrationsDir = join(import.meta.dirname, '..', 'prisma', 'migrations')
  const migrations = (await readdir(migrationsDir, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()

  const client = new pg.Client({ connectionString: TEST_DATABASE_URL })
  await client.connect()
  try {
    await client.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;')
    for (const name of migrations) {
      await client.query(await readFile(join(migrationsDir, name, 'migration.sql'), 'utf8'))
    }
  } finally {
    await client.end()
  }
}
