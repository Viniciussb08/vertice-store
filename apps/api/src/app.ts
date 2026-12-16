import { randomUUID } from 'node:crypto'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import rateLimit from '@fastify/rate-limit'
import Fastify from 'fastify'
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod'
import pkg from '../package.json' with { type: 'json' }
import type { Env } from './config/env'
import { buildLoggerOptions } from './lib/logger'
import { createPrisma } from './lib/prisma'
import { healthRoutes } from './modules/health/routes'
import { registerDocs } from './plugins/docs'
import { registerErrorHandling } from './plugins/error-handler'

export async function buildApp(env: Env) {
  const app = Fastify({
    logger: buildLoggerOptions(env),
    trustProxy: env.TRUST_PROXY,
    genReqId: () => randomUUID(),
    // O id é sempre gerado pelo servidor: um header vindo do cliente não é confiável.
    requestIdHeader: false,
  }).withTypeProvider<ZodTypeProvider>()

  // Um único cliente por processo; a conexão fecha junto com a aplicação.
  const prisma = createPrisma(env.DATABASE_URL)
  app.decorate('prisma', prisma)
  app.addHook('onClose', async () => {
    await prisma.$disconnect()
  })

  app.setValidatorCompiler(validatorCompiler)
  app.setSerializerCompiler(serializerCompiler)
  registerErrorHandling(app)

  app.addHook('onRequest', async (request, reply) => {
    reply.header('x-request-id', request.id)
  })

  await app.register(helmet)
  await app.register(cors, {
    // Lista (e não string) para o header só ser enviado quando a origem coincidir.
    origin: [env.WEB_ORIGIN],
    credentials: true,
  })
  await app.register(rateLimit, {
    global: true,
    max: env.RATE_LIMIT_MAX,
    timeWindow: '1 minute',
  })

  if (env.API_DOCS_ENABLED) {
    await registerDocs(app, pkg.version)
  }

  await app.register(
    async (api) => {
      await api.register(healthRoutes, { version: pkg.version })
    },
    { prefix: '/api' },
  )

  return app
}

export type App = Awaited<ReturnType<typeof buildApp>>
