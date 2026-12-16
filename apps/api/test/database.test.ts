import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { runSeed } from '../prisma/seed-runner'
import { verifyPassword } from '../src/lib/password'
import { testPrisma as db, truncateAll } from './db'

const users = {
  admin: { email: 'admin@vertice.test', password: 'senha-admin-teste' },
  customer: { email: 'cliente@vertice.test', password: 'senha-cliente-teste' },
}

beforeAll(async () => {
  await truncateAll()
  await runSeed(db, users)
})

afterAll(async () => {
  await db.$disconnect()
})

async function anyVariant() {
  return db.productVariant.findFirstOrThrow({
    where: { stock: { gt: 0 } },
    orderBy: { sku: 'asc' },
  })
}

async function createOrder(overrides: Record<string, unknown> = {}) {
  const user = await db.user.findUniqueOrThrow({ where: { email: users.customer.email } })
  return db.order.create({
    data: {
      userId: user.id,
      subtotalCents: 38900,
      discountCents: 0,
      shippingCents: 2500,
      totalCents: 41400,
      shipRecipient: 'Cliente Demonstração',
      shipZipCode: '88130000',
      shipStreet: 'Rua das Palmeiras',
      shipNumber: '100',
      shipDistrict: 'Centro',
      shipCity: 'Palhoça',
      shipState: 'SC',
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      ...overrides,
    },
  })
}

describe('seed de demonstração', () => {
  it('é idempotente: rodar de novo não duplica nada', async () => {
    const count = () =>
      Promise.all([
        db.category.count(),
        db.product.count(),
        db.productVariant.count(),
        db.productImage.count(),
        db.inventoryMovement.count(),
        db.coupon.count(),
        db.user.count(),
      ])
    const before = await count()
    await runSeed(db, users)
    expect(await count()).toEqual(before)
  })

  it('não sobrescreve estoque ajustado depois nem a senha de quem já existe', async () => {
    const variant = await anyVariant()
    await db.productVariant.update({ where: { id: variant.id }, data: { stock: 77 } })
    const admin = await db.user.findUniqueOrThrow({ where: { email: users.admin.email } })

    await runSeed(db, { ...users, admin: { ...users.admin, password: 'outra-senha-qualquer' } })

    const after = await db.productVariant.findUniqueOrThrow({ where: { id: variant.id } })
    expect(after.stock).toBe(77)
    const adminAfter = await db.user.findUniqueOrThrow({ where: { email: users.admin.email } })
    expect(adminAfter.passwordHash).toBe(admin.passwordHash)
    await expect(verifyPassword(adminAfter.passwordHash, users.admin.password)).resolves.toBe(true)
  })

  it('registra a entrada inicial de estoque no histórico de movimentações', async () => {
    const movement = await db.inventoryMovement.findFirstOrThrow({ include: { variant: true } })
    expect(movement.type).toBe('ADJUSTMENT')
    expect(movement.quantity).toBeGreaterThan(0)
  })

  it('mantém o "a partir de" igual ao menor preço das variantes ativas', async () => {
    const products = await db.product.findMany({ include: { variants: true } })
    for (const product of products) {
      const prices = product.variants.filter((v) => v.isActive).map((v) => v.priceCents)
      expect(product.minPriceCents).toBe(Math.min(...prices))
    }
  })
})

describe('integridade garantida pelo banco', () => {
  it('estoque nunca fica negativo', async () => {
    const variant = await anyVariant()
    await expect(
      db.productVariant.update({ where: { id: variant.id }, data: { stock: -1 } }),
    ).rejects.toThrow(/ProductVariant_stock_chk/)
  })

  it('duas compras simultâneas da última unidade: só uma reserva passa', async () => {
    const variant = await anyVariant()
    await db.productVariant.update({ where: { id: variant.id }, data: { stock: 1 } })

    // Padrão usado na criação do pedido: decremento condicional, atômico no banco.
    const reserve = () =>
      db.productVariant.updateMany({
        where: { id: variant.id, stock: { gte: 1 } },
        data: { stock: { decrement: 1 } },
      })
    const results = await Promise.all([reserve(), reserve(), reserve()])

    expect(results.map((r) => r.count).sort()).toEqual([0, 0, 1])
    const after = await db.productVariant.findUniqueOrThrow({ where: { id: variant.id } })
    expect(after.stock).toBe(0)
  })

  it('preço "de" precisa ser maior que o preço atual', async () => {
    const variant = await anyVariant()
    await expect(
      db.productVariant.update({
        where: { id: variant.id },
        data: { compareAtPriceCents: variant.priceCents },
      }),
    ).rejects.toThrow(/ProductVariant_compareAt_chk/)
  })

  it('e-mail é sempre armazenado em minúsculas', async () => {
    await expect(
      db.user.create({ data: { email: 'Ana@Exemplo.com', name: 'Ana', passwordHash: 'x' } }),
    ).rejects.toThrow(/User_email_lowercase_chk/)
  })

  it('só existe um endereço padrão por usuário', async () => {
    const user = await db.user.findUniqueOrThrow({ where: { email: users.customer.email } })
    const address = {
      userId: user.id,
      label: 'Casa',
      recipientName: 'Cliente',
      zipCode: '88130000',
      street: 'Rua A',
      number: '1',
      district: 'Centro',
      city: 'Palhoça',
      state: 'SC',
      isDefault: true,
    }
    await db.address.create({ data: address })
    await expect(db.address.create({ data: { ...address, label: 'Trabalho' } })).rejects.toThrow(
      /Address_one_default_per_user_idx|Unique constraint/,
    )
    // Endereços não padrão são ilimitados.
    await db.address.create({ data: { ...address, label: 'Trabalho', isDefault: false } })
  })

  it('CEP e UF precisam estar no formato certo', async () => {
    const user = await db.user.findUniqueOrThrow({ where: { email: users.customer.email } })
    const base = {
      userId: user.id,
      label: 'X',
      recipientName: 'X',
      street: 'Rua',
      number: '1',
      district: 'B',
      city: 'C',
    }
    await expect(
      db.address.create({ data: { ...base, zipCode: '8813000A', state: 'SC' } }),
    ).rejects.toThrow(/Address_zipCode_chk/)
    await expect(
      db.address.create({ data: { ...base, zipCode: '88130000', state: 'sc' } }),
    ).rejects.toThrow(/Address_state_chk/)
  })

  it('total do pedido precisa fechar com subtotal − desconto + frete', async () => {
    await expect(createOrder({ totalCents: 100 })).rejects.toThrow(/Order_total_chk/)
    await expect(
      createOrder({ discountCents: 50000, totalCents: 38900 - 50000 + 2500 }),
    ).rejects.toThrow(/Order_discount_chk/)
    await expect(createOrder()).resolves.toMatchObject({ totalCents: 41400 })
  })

  it('total do item precisa ser preço unitário × quantidade', async () => {
    const order = await createOrder()
    const variant = await anyVariant()
    const item = {
      orderId: order.id,
      productId: variant.productId,
      variantId: variant.id,
      productName: 'Produto',
      variantLabel: 'M · Cor',
      sku: variant.sku,
      unitPriceCents: 1000,
      quantity: 3,
    }
    await expect(db.orderItem.create({ data: { ...item, totalCents: 2999 } })).rejects.toThrow(
      /OrderItem_total_chk/,
    )
    await expect(db.orderItem.create({ data: { ...item, totalCents: 3000 } })).resolves.toBeTruthy()
  })

  it('número do pedido é sequencial e único', async () => {
    const a = await createOrder()
    const b = await createOrder()
    expect(b.number).toBe(a.number + 1)
  })

  it('cupom: percentual entre 1 e 100, código em maiúsculas, uso dentro do limite', async () => {
    await expect(
      db.coupon.create({ data: { code: 'METADE', type: 'PERCENTAGE', value: 150 } }),
    ).rejects.toThrow(/Coupon_value_chk/)
    await expect(
      db.coupon.create({ data: { code: 'minusculo', type: 'FIXED', value: 1000 } }),
    ).rejects.toThrow(/Coupon_code_uppercase_chk/)
    await expect(
      db.coupon.create({
        data: { code: 'ESGOTADO', type: 'FIXED', value: 1000, usageLimit: 1, usageCount: 2 },
      }),
    ).rejects.toThrow(/Coupon_usage_chk/)
  })

  it('variante já vendida não pode ser apagada (o histórico do pedido continua íntegro)', async () => {
    const order = await createOrder()
    const variant = await anyVariant()
    await db.orderItem.create({
      data: {
        orderId: order.id,
        productId: variant.productId,
        variantId: variant.id,
        productName: 'Produto',
        variantLabel: 'M',
        sku: variant.sku,
        unitPriceCents: 1000,
        quantity: 1,
        totalCents: 1000,
      },
    })
    await expect(db.productVariant.delete({ where: { id: variant.id } })).rejects.toThrow()
    await expect(db.product.delete({ where: { id: variant.productId } })).rejects.toThrow()
  })

  it('cliente com pedidos não pode ser apagado; apagar o usuário leva carrinho e favoritos', async () => {
    const customer = await db.user.findUniqueOrThrow({ where: { email: users.customer.email } })
    await expect(db.user.delete({ where: { id: customer.id } })).rejects.toThrow()

    const product = await db.product.findFirstOrThrow()
    const temp = await db.user.create({
      data: {
        email: 'temporario@vertice.test',
        name: 'Temp',
        passwordHash: 'x',
        cart: { create: {} },
        favorites: { create: { productId: product.id } },
      },
    })
    await db.user.delete({ where: { id: temp.id } })
    await expect(db.cart.count({ where: { userId: temp.id } })).resolves.toBe(0)
    await expect(db.favorite.count({ where: { userId: temp.id } })).resolves.toBe(0)
  })
})

describe('busca por nome', () => {
  it('ILIKE com curinga dos dois lados usa o índice trigram', async () => {
    const plan = await db.$transaction(async (tx) => {
      await tx.$executeRawUnsafe('SET LOCAL enable_seqscan = off')
      return tx.$queryRawUnsafe<{ 'QUERY PLAN': string }[]>(
        `EXPLAIN SELECT id FROM "Product" WHERE name ILIKE '%linho%'`,
      )
    })
    expect(plan.map((row) => row['QUERY PLAN']).join('\n')).toContain('Product_name_trgm_idx')
  })

  it('encontra produtos por trecho do nome, sem diferenciar maiúsculas', async () => {
    const found = await db.product.findMany({
      where: { name: { contains: 'LINHO', mode: 'insensitive' } },
      select: { slug: true },
      orderBy: { slug: 'asc' },
    })
    expect(found.map((p) => p.slug)).toEqual([
      'calca-de-linho-com-cordao',
      'camisa-de-linho-lavado',
    ])
  })
})
