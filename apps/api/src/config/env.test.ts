import { describe, expect, it } from 'vitest'
import { loadEnv } from './env'

const DATABASE_URL = 'postgresql://u:p@localhost:5432/db'
const load = (vars: Record<string, string> = {}) => loadEnv({ DATABASE_URL, ...vars })

describe('loadEnv', () => {
  it('aplica valores padrão seguros', () => {
    const env = load()
    expect(env.NODE_ENV).toBe('development')
    expect(env.PORT).toBe(3333)
    expect(env.TRUST_PROXY).toBe(false)
    expect(env.API_DOCS_ENABLED).toBe(true)
  })

  it('converte valores booleanos textuais corretamente', () => {
    // z.coerce.boolean() trataria "false" como true; aqui não.
    expect(load({ API_DOCS_ENABLED: 'false' }).API_DOCS_ENABLED).toBe(false)
    expect(load({ TRUST_PROXY: '1' }).TRUST_PROXY).toBe(true)
  })

  it('exige DATABASE_URL no formato postgresql://', () => {
    expect(() => loadEnv({})).toThrow(/DATABASE_URL/)
    expect(() => load({ DATABASE_URL: 'mysql://u:p@h/db' })).toThrow(/postgresql/)
  })

  it('falha na inicialização com mensagem legível quando algo é inválido', () => {
    expect(() => load({ PORT: 'abc' })).toThrow(/PORT/)
    expect(() => load({ WEB_ORIGIN: 'não é url' })).toThrow(/WEB_ORIGIN/)
    expect(() => load({ TRUST_PROXY: 'talvez' })).toThrow(/TRUST_PROXY/)
  })
})
