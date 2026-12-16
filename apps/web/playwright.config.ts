import { defineConfig, devices } from '@playwright/test'

// Em ambientes sem o download de browsers do Playwright, aponte para um Chrome instalado.
const executablePath = process.env.PLAYWRIGHT_CHROME_PATH
const launchOptions = executablePath ? { executablePath } : {}

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, launchOptions },
    },
    { name: 'mobile', use: { ...devices['Pixel 7'], launchOptions } },
  ],
  webServer: [
    {
      command: 'pnpm --filter @vertice/api dev',
      url: 'http://localhost:3333/api/health',
      reuseExistingServer: !process.env.CI,
      env: { LOG_LEVEL: 'warn' },
    },
    {
      command: 'pnpm --filter @vertice/web dev',
      url: 'http://localhost:5173',
      reuseExistingServer: !process.env.CI,
    },
  ],
})
