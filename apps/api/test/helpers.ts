import { buildApp } from '../src/app'
import { loadEnv } from '../src/config/env'
import { TEST_DATABASE_URL } from './database-url'

export function testEnv(overrides: Record<string, string> = {}) {
  return loadEnv({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    DATABASE_URL: TEST_DATABASE_URL,
    ...overrides,
  })
}

export async function createTestApp(overrides: Record<string, string> = {}) {
  return buildApp(testEnv(overrides))
}
