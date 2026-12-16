import { apiErrorBodySchema, healthResponseSchema } from '@vertice/shared'
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { afterEach, describe, expect, it } from 'vitest'
import { z } from 'zod'
import type { App } from '../src/app'
import { AppError } from '../src/lib/errors'
import { createTestApp } from './helpers'

/** Rotas usadas só pelos testes para exercitar o tratamento global de erros. */
const probeRoutes: FastifyPluginAsyncZod = async (app) => {
  app.post(
    '/probe/validate',
    { schema: { body: z.object({ email: z.email(), quantity: z.number().int().positive() }) } },
    async (request) => ({ ok: true, email: request.body.email }),
  )
  app.get('/probe/domain-error', async () => {
    throw new AppError(409, 'CONFLICT', 'Estoque insuficiente.', { variantId: 'v1' })
  })
  app.get('/probe/crash', async () => {
    throw new Error('conexão com db-interno:5432 recusada')
  })
}

let app: App
afterEach(async () => {
  await app.close()
})

async function appWithProbes(overrides: Record<string, string> = {}) {
  app = await createTestApp(overrides)
  await app.register(probeRoutes, { prefix: '/api' })
  await app.ready()
  return app
}

describe('GET /api/health', () => {
  it('responde no contrato compartilhado e devolve o id da requisição', async () => {
    app = await createTestApp()
    const res = await app.inject({ method: 'GET', url: '/api/health' })
    expect(res.statusCode).toBe(200)
    expect(healthResponseSchema.parse(res.json()).status).toBe('ok')
    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('aplica headers de segurança', async () => {
    app = await createTestApp()
    const res = await app.inject({ method: 'GET', url: '/api/health' })
    expect(res.headers['x-content-type-options']).toBe('nosniff')
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN')
  })
})

describe('GET /api/health/ready', () => {
  it('responde ready quando o banco está acessível', async () => {
    app = await createTestApp()
    const res = await app.inject({ method: 'GET', url: '/api/health/ready' })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({ status: 'ready' })
  })

  it('responde 503 sem expor detalhes quando o banco está fora do ar', async () => {
    app = await createTestApp({ DATABASE_URL: 'postgresql://vertice:vertice@127.0.0.1:1/nada' })
    const res = await app.inject({ method: 'GET', url: '/api/health/ready' })
    expect(res.statusCode).toBe(503)
    expect(apiErrorBodySchema.parse(res.json()).error.code).toBe('SERVICE_UNAVAILABLE')
    expect(res.body).not.toContain('127.0.0.1')
  })
})

describe('tratamento global de erros', () => {
  it('rota inexistente → 404 no formato padrão', async () => {
    await appWithProbes()
    const res = await app.inject({ method: 'GET', url: '/api/nao-existe' })
    expect(res.statusCode).toBe(404)
    const body = apiErrorBodySchema.parse(res.json())
    expect(body.error.code).toBe('NOT_FOUND')
    expect(body.requestId).toBe(res.headers['x-request-id'])
  })

  it('corpo inválido → 400 VALIDATION_ERROR com os campos afetados', async () => {
    await appWithProbes()
    const res = await app.inject({
      method: 'POST',
      url: '/api/probe/validate',
      payload: { email: 'invalido', quantity: -1 },
    })
    expect(res.statusCode).toBe(400)
    const body = apiErrorBodySchema.parse(res.json())
    expect(body.error.code).toBe('VALIDATION_ERROR')
    const details = body.error.details as { source: string; issues: { path: string }[] }
    expect(details.source).toBe('body')
    expect(details.issues.map((i) => i.path).sort()).toEqual(['email', 'quantity'])
  })

  it('JSON malformado → 400 BAD_REQUEST sem detalhes internos', async () => {
    await appWithProbes()
    const res = await app.inject({
      method: 'POST',
      url: '/api/probe/validate',
      headers: { 'content-type': 'application/json' },
      payload: '{"email":',
    })
    expect(res.statusCode).toBe(400)
    expect(apiErrorBodySchema.parse(res.json()).error.code).toBe('BAD_REQUEST')
  })

  it('erro de domínio mantém status, código, mensagem e detalhes', async () => {
    await appWithProbes()
    const res = await app.inject({ method: 'GET', url: '/api/probe/domain-error' })
    expect(res.statusCode).toBe(409)
    expect(res.json()).toMatchObject({
      error: { code: 'CONFLICT', message: 'Estoque insuficiente.', details: { variantId: 'v1' } },
    })
  })

  it('erro inesperado → 500 genérico, sem vazar a mensagem original', async () => {
    await appWithProbes()
    const res = await app.inject({ method: 'GET', url: '/api/probe/crash' })
    expect(res.statusCode).toBe(500)
    expect(res.json()).toMatchObject({ error: { code: 'INTERNAL_ERROR' } })
    expect(res.body).not.toContain('db-interno')
  })
})

describe('rate limiting', () => {
  it('bloqueia após o limite com 429 RATE_LIMITED', async () => {
    await appWithProbes({ RATE_LIMIT_MAX: '2' })
    const hit = () => app.inject({ method: 'GET', url: '/api/probe/domain-error' })
    expect((await hit()).statusCode).toBe(409)
    expect((await hit()).statusCode).toBe(409)
    const blocked = await hit()
    expect(blocked.statusCode).toBe(429)
    expect(apiErrorBodySchema.parse(blocked.json()).error.code).toBe('RATE_LIMITED')
    expect(blocked.headers['retry-after']).toBeDefined()
  })

  it('não limita o health check', async () => {
    app = await createTestApp({ RATE_LIMIT_MAX: '1' })
    for (let i = 0; i < 3; i++) {
      expect((await app.inject({ method: 'GET', url: '/api/health' })).statusCode).toBe(200)
    }
  })
})

describe('CORS', () => {
  const preflight = (origin: string) =>
    app.inject({
      method: 'OPTIONS',
      url: '/api/health',
      headers: { origin, 'access-control-request-method': 'POST' },
    })

  it('libera apenas a origem configurada, com credenciais', async () => {
    app = await createTestApp({ WEB_ORIGIN: 'https://loja.vertice.test' })
    const allowed = await preflight('https://loja.vertice.test')
    expect(allowed.headers['access-control-allow-origin']).toBe('https://loja.vertice.test')
    expect(allowed.headers['access-control-allow-credentials']).toBe('true')

    const denied = await preflight('https://site-malicioso.test')
    expect(denied.headers['access-control-allow-origin']).toBeUndefined()
  })
})

describe('documentação OpenAPI', () => {
  it('é gerada a partir dos schemas das rotas', async () => {
    app = await createTestApp()
    const res = await app.inject({ method: 'GET', url: '/api/docs/json' })
    expect(res.statusCode).toBe(200)
    const doc = res.json<{ openapi: string; paths: Record<string, unknown> }>()
    expect(doc.openapi).toMatch(/^3\./)
    expect(doc.paths).toHaveProperty('/api/health')
  })

  it('pode ser desligada por variável de ambiente', async () => {
    app = await createTestApp({ API_DOCS_ENABLED: 'false' })
    const res = await app.inject({ method: 'GET', url: '/api/docs/json' })
    expect(res.statusCode).toBe(404)
  })
})
