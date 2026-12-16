import { healthResponseSchema } from '@vertice/shared'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'

export const healthRoutes: FastifyPluginAsyncZod<{ version: string }> = async (app, opts) => {
  app.get(
    '/health',
    {
      // Sondagens do orquestrador não devem consumir o limite de requisições.
      config: { rateLimit: false },
      schema: {
        tags: ['Sistema'],
        summary: 'Verifica se a API está no ar',
        response: { 200: healthResponseSchema },
      },
    },
    async () => ({
      status: 'ok' as const,
      version: opts.version,
      uptimeSeconds: Math.floor(process.uptime()),
    }),
  )
}
