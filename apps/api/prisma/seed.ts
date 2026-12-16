/** Executa o seed de demonstração: `pnpm db:seed`. A lógica está em seed-runner.ts. */
import { z } from 'zod'
import { createPrisma } from '../src/lib/prisma'
import { runSeed } from './seed-runner'

const env = z
  .object({
    NODE_ENV: z.string().default('development'),
    DATABASE_URL: z.string().min(1),
    SEED_ALLOW_PRODUCTION: z.enum(['true', 'false']).default('false'),
    SEED_ADMIN_EMAIL: z.email().default('admin@vertice.local'),
    SEED_ADMIN_PASSWORD: z.string().min(10),
    SEED_CUSTOMER_EMAIL: z.email().default('cliente@vertice.local'),
    SEED_CUSTOMER_PASSWORD: z.string().min(10),
  })
  .parse(process.env)

if (env.NODE_ENV === 'production' && env.SEED_ALLOW_PRODUCTION !== 'true') {
  console.error('Seed bloqueado em produção. Defina SEED_ALLOW_PRODUCTION=true para forçar.')
  process.exit(1)
}

const prisma = createPrisma(env.DATABASE_URL)

runSeed(prisma, {
  admin: { email: env.SEED_ADMIN_EMAIL, password: env.SEED_ADMIN_PASSWORD },
  customer: { email: env.SEED_CUSTOMER_EMAIL, password: env.SEED_CUSTOMER_PASSWORD },
})
  .then((s) =>
    console.warn(
      `Seed concluído: ${s.categories} categorias, ${s.products} produtos, ${s.variants} variantes, ` +
        `${s.units} unidades em estoque, ${s.coupons} cupons.`,
    ),
  )
  .catch((err: unknown) => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
