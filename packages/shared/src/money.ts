/**
 * Valores monetários trafegam e são armazenados como inteiros em centavos.
 * Conversões para decimal acontecem apenas na borda (exibição e APIs externas).
 */

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export function assertCents(value: number): void {
  if (!Number.isSafeInteger(value)) {
    throw new TypeError(`Valor monetário inválido: esperado inteiro em centavos, recebido ${value}`)
  }
}

/** 12990 → "R$ 129,90" */
export function formatBRL(cents: number): string {
  assertCents(cents)
  return brl.format(cents / 100)
}
