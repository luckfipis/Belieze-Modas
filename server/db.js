import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS admins (
    id SERIAL PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    admin_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL
  );
  CREATE TABLE IF NOT EXISTS images (
    id SERIAL PRIMARY KEY,
    data BYTEA NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  -- Versão leve da foto, para as listas de peças.
  ALTER TABLE images ADD COLUMN IF NOT EXISTS small BYTEA;
  -- Cada "Publicar" vira uma linha nova; o site mostra sempre a última.
  CREATE TABLE IF NOT EXISTS site_versions (
    id SERIAL PRIMARY KEY,
    data JSONB NOT NULL,
    published_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  -- Valores em centavos. items é uma cópia das peças como estavam na hora da compra.
  CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    token TEXT NOT NULL UNIQUE,
    items JSONB NOT NULL,
    discounts JSONB NOT NULL,
    subtotal INTEGER NOT NULL,
    shipping INTEGER NOT NULL,
    total INTEGER NOT NULL,
    customer JSONB NOT NULL,
    kind TEXT NOT NULL,
    address JSONB,
    pay_url TEXT,
    payment_status TEXT NOT NULL DEFAULT 'new',
    payment_id TEXT,
    payment_method TEXT,
    extra_payment_id TEXT,
    tracking TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    checked_at TIMESTAMPTZ,
    paid_at TIMESTAMPTZ,
    done_at TIMESTAMPTZ
  );
`

// PostgreSQL de verdade quando há DATABASE_URL; senão, um PostgreSQL embutido
// que guarda tudo na pasta `dir` (só para desenvolvimento).
export async function openDb({ url, dir }) {
  const db = url ? await openPostgres(url) : await openEmbedded(dir)
  await db.exec(SCHEMA)
  return db
}

async function openPostgres(url) {
  const { default: pg } = await import('pg')
  const pool = new pg.Pool({ connectionString: url })
  pool.on('error', (err) => console.error('Conexão com o banco caiu:', err.message))
  return {
    query: async (text, params) => (await pool.query(text, params)).rows,
    exec: (text) => pool.query(text),
    close: () => pool.end(),
  }
}

// Sem `dir`, o banco fica só na memória (usado nos testes).
export async function openEmbedded(dir) {
  const { PGlite } = await import('@electric-sql/pglite')
  const unlock = dir ? lock(dir) : () => {}
  const pglite = await PGlite.create(dir ? join(dir, 'banco') : undefined)
  return {
    query: async (text, params) => (await pglite.query(text, params)).rows,
    exec: (text) => pglite.exec(text),
    close: async () => {
      await pglite.close()
      unlock()
    },
  }
}

// O banco embutido se corrompe se dois programas abrirem a mesma pasta.
function lock(dir) {
  mkdirSync(dir, { recursive: true })
  const file = join(dir, 'em-uso.pid')
  if (existsSync(file) && isRunning(Number(readFileSync(file, 'utf8')))) {
    throw new Error('O banco local já está aberto em outro terminal. Feche o outro servidor (Ctrl+C) e tente de novo.')
  }
  writeFileSync(file, String(process.pid))
  return () => rmSync(file, { force: true })
}

function isRunning(pid) {
  try {
    process.kill(pid, 0) // sinal 0 só pergunta se o processo existe
    return true
  } catch {
    return false
  }
}
