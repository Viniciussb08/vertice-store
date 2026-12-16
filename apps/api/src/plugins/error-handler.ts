import type { ApiErrorBody, ErrorCode } from '@vertice/shared'
import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import {
  hasZodFastifySchemaValidationErrors,
  isResponseSerializationError,
} from 'fastify-type-provider-zod'
import { AppError } from '../lib/errors'

const clientErrors: Record<number, { code: ErrorCode; message: string }> = {
  400: { code: 'BAD_REQUEST', message: 'Requisição inválida.' },
  401: { code: 'UNAUTHORIZED', message: 'Autenticação necessária.' },
  403: { code: 'FORBIDDEN', message: 'Acesso negado.' },
  404: { code: 'NOT_FOUND', message: 'Recurso não encontrado.' },
  409: { code: 'CONFLICT', message: 'Conflito com o estado atual do recurso.' },
  413: { code: 'PAYLOAD_TOO_LARGE', message: 'Conteúdo maior que o permitido.' },
  429: { code: 'RATE_LIMITED', message: 'Muitas requisições. Tente novamente em instantes.' },
}

function send(
  reply: FastifyReply,
  request: FastifyRequest,
  status: number,
  error: ApiErrorBody['error'],
) {
  const body: ApiErrorBody = { error, requestId: request.id }
  return reply.status(status).send(body)
}

export function registerErrorHandling(app: FastifyInstance) {
  app.setErrorHandler((err: FastifyError, request, reply) => {
    if (err instanceof AppError) {
      return send(reply, request, err.statusCode, {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined && { details: err.details }),
      })
    }

    if (hasZodFastifySchemaValidationErrors(err)) {
      return send(reply, request, 400, {
        code: 'VALIDATION_ERROR',
        message: 'Os dados enviados são inválidos.',
        details: {
          source: err.validationContext,
          issues: err.validation.map((issue) => ({
            path: issue.instancePath.replace(/^\//, '').replaceAll('/', '.'),
            message: issue.message,
          })),
        },
      })
    }

    if (isResponseSerializationError(err)) {
      // Resposta fora do contrato é bug nosso: registra o detalhe, não expõe ao cliente.
      request.log.error({ err, issues: err.cause.issues }, 'resposta fora do schema')
      return send(reply, request, 500, {
        code: 'INTERNAL_ERROR',
        message: 'Erro interno. Tente novamente mais tarde.',
      })
    }

    const status = err.statusCode ?? 500
    if (status < 500) {
      const known = clientErrors[status] ?? clientErrors[400]!
      return send(reply, request, status, known)
    }

    request.log.error({ err }, 'erro não tratado')
    return send(reply, request, 500, {
      code: 'INTERNAL_ERROR',
      message: 'Erro interno. Tente novamente mais tarde.',
    })
  })

  app.setNotFoundHandler((request, reply) =>
    send(reply, request, 404, { code: 'NOT_FOUND', message: 'Rota não encontrada.' }),
  )
}
