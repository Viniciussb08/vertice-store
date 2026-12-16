import { apiErrorBodySchema, type ErrorCode } from '@vertice/shared'
import type { z } from 'zod'

export type ClientErrorCode = ErrorCode | 'NETWORK_ERROR' | 'INVALID_RESPONSE'

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ClientErrorCode,
    message: string,
    readonly details?: unknown,
    readonly requestId?: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

type RequestOptions<T> = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  /** Schema da resposta: o contrato é conferido em tempo de execução, não só no tipo. */
  schema: z.ZodType<T>
  signal?: AbortSignal
}

/**
 * Único ponto de saída do front para a API. Mesma origem (proxy do Vite / Nginx),
 * cookies de sessão enviados automaticamente.
 */
export async function api<T>(path: string, options: RequestOptions<T>): Promise<T> {
  const { method = 'GET', body, schema, signal } = options

  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: 'include',
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') throw cause
    throw new ApiError(0, 'NETWORK_ERROR', 'Não foi possível conectar. Verifique sua conexão.')
  }

  const payload: unknown =
    response.status === 204 ? undefined : await response.json().catch(() => undefined)

  if (!response.ok) {
    const parsed = apiErrorBodySchema.safeParse(payload)
    if (parsed.success) {
      const { error, requestId } = parsed.data
      throw new ApiError(response.status, error.code, error.message, error.details, requestId)
    }
    throw new ApiError(response.status, 'INTERNAL_ERROR', 'Algo deu errado. Tente novamente.')
  }

  const result = schema.safeParse(payload)
  if (!result.success) {
    throw new ApiError(response.status, 'INVALID_RESPONSE', 'Resposta inesperada do servidor.')
  }
  return result.data
}
