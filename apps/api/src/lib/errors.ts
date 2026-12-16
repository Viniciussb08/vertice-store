import type { ErrorCode } from '@vertice/shared'

/**
 * Erro de domínio com status HTTP e código estável.
 * Tudo que não for AppError (ou erro 4xx do próprio Fastify) vira 500 com mensagem genérica.
 */
export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message)
    this.name = 'AppError'
  }
}

export const notFound = (message = 'Recurso não encontrado.') =>
  new AppError(404, 'NOT_FOUND', message)

export const conflict = (message: string, details?: unknown) =>
  new AppError(409, 'CONFLICT', message, details)
