import { buildApp } from './app'
import { loadEnv } from './config/env'

const env = loadEnv()
const app = await buildApp(env)

const shutdown = async (signal: string) => {
  app.log.info({ signal }, 'encerrando')
  await app.close()
  process.exit(0)
}
process.once('SIGINT', (signal) => void shutdown(signal))
process.once('SIGTERM', (signal) => void shutdown(signal))

try {
  await app.listen({ host: env.HOST, port: env.PORT })
} catch (err) {
  app.log.error({ err }, 'falha ao iniciar')
  process.exit(1)
}
