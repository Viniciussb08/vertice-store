import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { api, ApiError } from './api'

const schema = z.object({ status: z.literal('ok') })

function mockFetch(impl: () => Promise<Response>) {
  const fn = vi.fn(impl)
  vi.stubGlobal('fetch', fn)
  return fn
}

const json = (status: number, body: unknown) =>
  Promise.resolve(
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }),
  )

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('api()', () => {
  it('chama a API na mesma origem, com cookies, e valida a resposta', async () => {
    const fetchMock = mockFetch(() => json(200, { status: 'ok' }))
    await expect(api('/health', { schema })).resolves.toEqual({ status: 'ok' })
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/health')
    expect(init.credentials).toBe('include')
  })

  it('envia corpo JSON com content-type', async () => {
    const fetchMock = mockFetch(() => json(200, { status: 'ok' }))
    await api('/x', { method: 'POST', body: { a: 1 }, schema })
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(init.body).toBe('{"a":1}')
    expect(init.headers).toEqual({ 'content-type': 'application/json' })
  })

  it('converte o erro padrão da API em ApiError com código e detalhes', async () => {
    mockFetch(() =>
      json(409, {
        error: { code: 'CONFLICT', message: 'Estoque insuficiente.', details: { left: 1 } },
        requestId: 'req-1',
      }),
    )
    const err = await api('/x', { schema }).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err).toMatchObject({
      status: 409,
      code: 'CONFLICT',
      message: 'Estoque insuficiente.',
      details: { left: 1 },
      requestId: 'req-1',
    })
  })

  it('erro fora do contrato vira mensagem genérica', async () => {
    mockFetch(() => Promise.resolve(new Response('<html>502</html>', { status: 502 })))
    await expect(api('/x', { schema })).rejects.toMatchObject({
      status: 502,
      code: 'INTERNAL_ERROR',
    })
  })

  it('resposta 200 fora do schema é rejeitada', async () => {
    mockFetch(() => json(200, { status: 'quebrado' }))
    await expect(api('/x', { schema })).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  })

  it('falha de rede vira NETWORK_ERROR', async () => {
    mockFetch(() => Promise.reject(new TypeError('Failed to fetch')))
    await expect(api('/x', { schema })).rejects.toMatchObject({ status: 0, code: 'NETWORK_ERROR' })
  })
})
