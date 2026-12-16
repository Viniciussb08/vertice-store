import { Writable } from 'node:stream'
import pino from 'pino'
import { describe, expect, it } from 'vitest'
import { redactPaths } from './logger'

function captureLogger() {
  const lines: string[] = []
  const stream = new Writable({
    write(chunk: Buffer, _enc, done) {
      lines.push(chunk.toString())
      done()
    },
  })
  const logger = pino({ redact: { paths: redactPaths, censor: '[REDACTED]' } }, stream)
  return { logger, output: () => lines.join('') }
}

describe('redação de dados sensíveis nos logs', () => {
  it('oculta senhas, tokens e headers de autenticação', () => {
    const { logger, output } = captureLogger()
    logger.info(
      {
        body: { email: 'ana@exemplo.com', password: 'segredo-123', token: 'tok_abc' },
        session: { refreshToken: 'rt_xyz', accessToken: 'at_xyz' },
        req: { headers: { cookie: 'access=abc', authorization: 'Bearer abc' } },
      },
      'evento',
    )
    const text = output()
    for (const secret of [
      'segredo-123',
      'tok_abc',
      'rt_xyz',
      'at_xyz',
      'access=abc',
      'Bearer abc',
    ]) {
      expect(text).not.toContain(secret)
    }
    expect(text).toContain('[REDACTED]')
    // Dados não sensíveis continuam visíveis para diagnóstico.
    expect(text).toContain('ana@exemplo.com')
  })
})
