import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
if (existsSync(`${root}.env`)) process.loadEnvFile(`${root}.env`)

const { env } = process

export const production = env.NODE_ENV === 'production'
// `npm run dev` passa a porta como argumento, porque PORT pode já estar em uso pelo Vite.
export const port = Number(process.argv[2]) || Number(env.PORT) || 3001
export const setupCode = env.SETUP_CODE ?? ''
export const trustProxy = Number(env.TRUST_PROXY) || 0
export const clientIpHeader = env.CLIENT_IP_HEADER ?? ''
export const distDir = `${root}dist`
export const database = { url: env.DATABASE_URL, dir: env.DATA_DIR || `${root}data` }

if (production && !database.url) {
  throw new Error('Defina DATABASE_URL com o endereço do PostgreSQL. Veja o arquivo .env.example.')
}
