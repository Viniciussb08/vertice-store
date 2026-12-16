/**
 * Lógica do seed idempotente de demonstração. Pode rodar quantas vezes for preciso:
 * - categorias, produtos, variantes, cupons e usuários são localizados pela chave única
 *   (slug, SKU, código, e-mail) e atualizados;
 * - o estoque só é definido na criação da variante, com o movimento de entrada no histórico,
 *   para não apagar ajustes feitos depois pelo admin;
 * - a senha de usuários já existentes não é sobrescrita.
 */
import { hashPassword } from '../src/lib/password'
import type { Db, Tx } from '../src/lib/prisma'
import { refreshProductMinPrice } from '../src/modules/catalog/product-stats'
import { categories, coupons, products, type SeedProduct } from './seed-data'

async function seedUser(
  prisma: Db,
  email: string,
  name: string,
  password: string,
  role: 'ADMIN' | 'CUSTOMER',
) {
  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) {
    await prisma.user.update({ where: { email }, data: { name, role } })
    return
  }
  await prisma.user.create({
    data: {
      email,
      name,
      role,
      passwordHash: await hashPassword(password),
      emailVerifiedAt: new Date(),
    },
  })
}

async function seedProduct(tx: Tx, product: SeedProduct, categoryId: string) {
  const data = {
    name: product.name,
    description: product.description,
    details: product.details,
    categoryId,
    status: 'ACTIVE' as const,
    publishedAt: new Date(`${product.publishedAt}T12:00:00-03:00`),
  }
  const saved = await tx.product.upsert({
    where: { slug: product.slug },
    create: { slug: product.slug, ...data },
    update: data,
  })

  for (const variant of product.variants) {
    const sku = [product.skuPrefix, variant.size, variant.color]
      .join('-')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9-]+/g, '-')
      .toUpperCase()
    const fields = {
      size: variant.size,
      color: variant.color,
      colorHex: variant.colorHex,
      priceCents: variant.priceCents,
      compareAtPriceCents: variant.compareAtPriceCents ?? null,
    }

    const existing = await tx.productVariant.findUnique({ where: { sku } })
    if (existing) {
      await tx.productVariant.update({ where: { sku }, data: fields })
      continue
    }
    const created = await tx.productVariant.create({
      data: { productId: saved.id, sku, stock: variant.stock, ...fields },
    })
    if (variant.stock > 0) {
      await tx.inventoryMovement.create({
        data: {
          variantId: created.id,
          type: 'ADJUSTMENT',
          quantity: variant.stock,
          stockAfter: variant.stock,
          reason: 'Estoque inicial (seed)',
        },
      })
    }
  }

  // A galeria do seed é a fonte da verdade: substituída inteira a cada execução.
  await tx.productImage.deleteMany({ where: { productId: saved.id } })
  await tx.productImage.createMany({
    data: product.images.map((image, position) => ({
      productId: saved.id,
      url: image.url,
      alt: image.alt,
      color: image.color ?? null,
      position,
    })),
  })

  await refreshProductMinPrice(tx, saved.id)
}

export type SeedUsers = {
  admin: { email: string; password: string }
  customer: { email: string; password: string }
}

export async function runSeed(prisma: Db, users: SeedUsers) {
  const categoryIds = new Map<string, string>()
  for (const category of categories) {
    const { slug, ...data } = category
    const saved = await prisma.category.upsert({
      where: { slug },
      create: { slug, ...data },
      update: data,
    })
    categoryIds.set(slug, saved.id)
  }

  for (const product of products) {
    const categoryId = categoryIds.get(product.category)
    if (!categoryId) throw new Error(`Categoria desconhecida: ${product.category}`)
    await prisma.$transaction((tx) => seedProduct(tx, product, categoryId))
  }

  for (const { code, ...data } of coupons) {
    await prisma.coupon.upsert({ where: { code }, create: { code, ...data }, update: data })
  }

  await seedUser(prisma, users.admin.email, 'Administração Vértice', users.admin.password, 'ADMIN')
  await seedUser(
    prisma,
    users.customer.email,
    'Cliente Demonstração',
    users.customer.password,
    'CUSTOMER',
  )

  const [productCount, variantCount, stock] = await Promise.all([
    prisma.product.count(),
    prisma.productVariant.count(),
    prisma.productVariant.aggregate({ _sum: { stock: true } }),
  ])
  return {
    categories: categories.length,
    products: productCount,
    variants: variantCount,
    units: stock._sum.stock ?? 0,
    coupons: coupons.length,
  }
}
