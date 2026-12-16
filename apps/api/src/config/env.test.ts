import { describe, expect, it } from 'vitest'
import { loadEnv } from './env'

describe('loadEnv', () => {
  it('aplica valores padrão seguros', () => {
    const env = loadEnv({})
    expect(env.NODE_ENV).toBe('development')
    expect(env.PORT).toBe(3333)
    expect(env.TRUST_PROXY).toBe(false)
    expect(env.API_DOCS_ENABLED).toBe(true)
  })

  it('converte valores booleanos textuais corretamente', () => {
    // z.coerce.boolean() trataria "false" como true; aqui não.
    expect(loadEnv({ API_DOCS_ENABLED: 'false' }).API_DOCS_ENABLED).toBe(false)
    expect(loadEnv({ TRUST_PROXY: '1' }).TRUST_PROXY).toBe(true)
  })

  it('falha na inicialização com mensagem legível quando algo é inválido', () => {
    expect(() => loadEnv({ PORT: 'abc' })).toThrow(/PORT/)
    expect(() => loadEnv({ WEB_ORIGIN: 'não é url' })).toThrow(/WEB_ORIGIN/)
    expect(() => loadEnv({ TRUST_PROXY: 'talvez' })).toThrow(/TRUST_PROXY/)
  })
})
