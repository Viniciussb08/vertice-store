import { buildApp } from '../src/app'
import { loadEnv } from '../src/config/env'

export function testEnv(overrides: Record<string, string> = {}) {
  return loadEnv({ NODE_ENV: 'test', LOG_LEVEL: 'silent', ...overrides })
}

export async function createTestApp(overrides: Record<string, string> = {}) {
  return buildApp(testEnv(overrides))
}
