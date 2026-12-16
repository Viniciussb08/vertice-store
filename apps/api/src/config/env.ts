import { z } from 'zod'

const booleanish = z
  .enum(['true', 'false', '1', '0'])
  .transform((value) => value === 'true' || value === '1')

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().min(1).default('0.0.0.0'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3333),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  /** Origem do front. Em produção, front e API ficam na mesma origem atrás do Nginx. */
  WEB_ORIGIN: z.url().default('http://localhost:5173'),
  DATABASE_URL: z
    .string()
    .regex(/^postgres(ql)?:\/\//, 'Use uma URL postgresql://usuario:senha@host:porta/banco'),
  API_DOCS_ENABLED: booleanish.default(true),
  /** Ativar quando a API estiver atrás de um proxy reverso (Nginx), para ler o IP real. */
  TRUST_PROXY: booleanish.default(false),
  /** Requisições por minuto por IP no limite global. Rotas sensíveis têm limites próprios. */
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
})

export type Env = z.infer<typeof envSchema>

export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  const parsed = envSchema.safeParse(source)
  if (!parsed.success) {
    throw new Error(`Variáveis de ambiente inválidas:\n${z.prettifyError(parsed.error)}`)
  }
  return parsed.data
}
