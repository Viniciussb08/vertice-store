import type { Db } from '../lib/prisma'

declare module 'fastify' {
  interface FastifyInstance {
    prisma: Db
  }
}
