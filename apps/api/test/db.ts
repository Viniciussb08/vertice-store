import { createPrisma } from '../src/lib/prisma'
import { TEST_DATABASE_URL } from './database-url'

export const testPrisma = createPrisma(TEST_DATABASE_URL)

/** Esvazia todas as tabelas da aplicação, preservando o schema e o histórico de migrations. */
export async function truncateAll() {
  const rows = await testPrisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`
  if (rows.length === 0) return
  const tables = rows.map(({ tablename }) => `"public"."${tablename}"`).join(', ')
  await testPrisma.$executeRawUnsafe(`TRUNCATE TABLE ${tables} RESTART IDENTITY CASCADE`)
}
