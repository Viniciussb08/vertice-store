import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import type { FastifyInstance } from 'fastify'
import { jsonSchemaTransform } from 'fastify-type-provider-zod'

/** OpenAPI gerado a partir dos próprios schemas Zod das rotas: a documentação não descola do código. */
export async function registerDocs(app: FastifyInstance, version: string) {
  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Vértice Store API',
        description: 'API do e-commerce Vértice Store.',
        version,
      },
      servers: [{ url: '/' }],
    },
    transform: jsonSchemaTransform,
  })

  await app.register(swaggerUi, {
    routePrefix: '/api/docs',
    staticCSP: true,
  })
}
