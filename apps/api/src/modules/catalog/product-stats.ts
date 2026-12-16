import type { DbOrTx } from '../../lib/prisma'

/**
 * Mantém Product.minPriceCents coerente com as variantes ativas.
 * Deve ser chamado sempre que preço ou status de uma variante mudar.
 */
export async function refreshProductMinPrice(db: DbOrTx, productId: string) {
  const { _min } = await db.productVariant.aggregate({
    where: { productId, isActive: true },
    _min: { priceCents: true },
  })
  await db.product.update({
    where: { id: productId },
    data: { minPriceCents: _min.priceCents ?? 0 },
  })
}
