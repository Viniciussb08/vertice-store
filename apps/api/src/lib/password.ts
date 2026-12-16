import argon2 from 'argon2'

/**
 * Argon2id com os parâmetros padrão da biblioteca (64 MiB, 3 iterações, paralelismo 4),
 * acima do mínimo recomendado pela OWASP. O salt é gerado e embutido no hash.
 */
export function hashPassword(plain: string): Promise<string> {
  return argon2.hash(plain, { type: argon2.argon2id })
}

export async function verifyPassword(hash: string, plain: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plain)
  } catch {
    // Hash corrompido ou em formato inesperado: tratar como senha incorreta.
    return false
  }
}
