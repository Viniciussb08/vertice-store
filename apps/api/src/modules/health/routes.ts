import { healthResponseSchema } from '@vertice/shared'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { AppError } from '../../lib/errors'

export const healthRoutes: FastifyPluginAsyncZod<{ version: string }> = async (app, opts) => {
  // Sondagens do orquestrador não devem consumir o limite de requisições.
  const config = { rateLimit: false as const }

  app.get(
    '/health',
    {
      config,
      schema: {
        tags: ['Sistema'],
        summary: 'Liveness: o processo está no ar',
        response: { 200: healthResponseSchema },
      },
    },
    async () => ({
      status: 'ok' as const,
      version: opts.version,
      uptimeSeconds: Math.floor(process.uptime()),
    }),
  )

  app.get(
    '/health/ready',
    {
      config,
      schema: {
        tags: ['Sistema'],
        summary: 'Readiness: a API consegue falar com o banco',
        response: { 200: z.object({ status: z.literal('ready') }) },
      },
    },
    async (request) => {
      try {
        await app.prisma.$queryRaw`SELECT 1`
      } catch (err) {
        request.log.error({ err }, 'banco indisponível')
        throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Banco de dados indisponível.')
      }
      return { status: 'ready' as const }
    },
  )
}
