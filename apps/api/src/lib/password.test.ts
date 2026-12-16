import { describe, expect, it } from 'vitest'
import { hashPassword, verifyPassword } from './password'

describe('hash de senha', () => {
  it('usa argon2id com salt aleatório e nunca guarda a senha em claro', async () => {
    const a = await hashPassword('Linho#2026')
    const b = await hashPassword('Linho#2026')
    expect(a).toMatch(/^\$argon2id\$/)
    expect(a).not.toBe(b)
    expect(a).not.toContain('Linho#2026')
  })

  it('verifica a senha correta e rejeita a incorreta', async () => {
    const hash = await hashPassword('Linho#2026')
    await expect(verifyPassword(hash, 'Linho#2026')).resolves.toBe(true)
    await expect(verifyPassword(hash, 'linho#2026')).resolves.toBe(false)
  })

  it('trata hash inválido como senha incorreta, sem lançar erro', async () => {
    await expect(verifyPassword('nao-e-um-hash', 'qualquer')).resolves.toBe(false)
  })
})
