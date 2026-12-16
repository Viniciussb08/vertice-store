import { defineConfig } from 'prisma/config'

// O CLI do Prisma 7 não carrega o .env sozinho; o Node 22 faz isso sem dependência extra.
try {
  process.loadEnvFile('.env')
} catch {
  // Sem .env (CI, Docker): variáveis já vêm do ambiente.
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: process.env.DATABASE_URL ?? '',
  },
})
