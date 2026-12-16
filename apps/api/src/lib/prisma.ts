import { PrismaPg } from '@prisma/adapter-pg'
import { type Prisma, PrismaClient } from '../generated/prisma/client'

export function createPrisma(databaseUrl: string) {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) })
}

export type Db = ReturnType<typeof createPrisma>
/** Cliente dentro de uma transação interativa. Serviços aceitam os dois. */
export type Tx = Prisma.TransactionClient
export type DbOrTx = Db | Tx
