import { describe, expect, it } from 'vitest'
import { assertCents, formatBRL } from './money'

// Intl usa espaço não separável entre "R$" e o número.
const normalize = (s: string) => s.replace(/\u00a0/g, ' ')

describe('formatBRL', () => {
  it('formata centavos em reais no padrão brasileiro', () => {
    expect(normalize(formatBRL(12990))).toBe('R$ 129,90')
    expect(normalize(formatBRL(5))).toBe('R$ 0,05')
    expect(normalize(formatBRL(0))).toBe('R$ 0,00')
    expect(normalize(formatBRL(123456789))).toBe('R$ 1.234.567,89')
  })

  it('formata valores negativos (descontos)', () => {
    expect(normalize(formatBRL(-1500))).toBe('-R$ 15,00')
  })

  it('rejeita valores que não são centavos inteiros', () => {
    expect(() => formatBRL(19.9)).toThrow(TypeError)
    expect(() => formatBRL(Number.NaN)).toThrow(TypeError)
  })
})

describe('assertCents', () => {
  it('aceita inteiros seguros e rejeita o resto', () => {
    expect(() => assertCents(100)).not.toThrow()
    expect(() => assertCents(Number.MAX_SAFE_INTEGER + 1)).toThrow(TypeError)
    expect(() => assertCents(Infinity)).toThrow(TypeError)
  })
})
