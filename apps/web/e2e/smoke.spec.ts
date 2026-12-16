import { expect, test, type Page } from '@playwright/test'

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
}

test('guia de estilo carrega com fontes da marca e conversa com a API', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/\/design$/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Peças essenciais')
  await expect(page.getByTestId('api-status')).toContainText('API respondendo')

  // As fontes são servidas pela própria aplicação (Fontsource), não por CDN.
  await page.evaluate(() => document.fonts.ready)
  const fontsLoaded = await page.evaluate(() =>
    ['Bodoni Moda Variable', 'Schibsted Grotesk Variable', 'IBM Plex Mono'].map((family) =>
      document.fonts.check(`16px "${family}"`),
    ),
  )
  expect(fontsLoaded).toEqual([true, true, true])

  await expectNoHorizontalOverflow(page)
})

test('rota inexistente mostra a página 404 dentro do layout', async ({ page }) => {
  await page.goto('/colecao/nao-existe')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fora de coleção.')
  await expect(page.getByRole('link', { name: 'Vértice, página inicial' })).toBeVisible()
  await expectNoHorizontalOverflow(page)
})

test('link de pular para o conteúdo aparece no foco por teclado', async ({ page, isMobile }) => {
  test.skip(isMobile, 'navegação por teclado é verificada no desktop')
  await page.goto('/design')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'Pular para o conteúdo' })
  await expect(skip).toBeFocused()
  await expect(skip).toBeVisible()
})
