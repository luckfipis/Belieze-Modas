import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scryptAsync = promisify(scrypt)
const COOKIE = 'belieze_sessao'
const SESSION_DAYS = 30

const sha256 = (text) => createHash('sha256').update(text).digest('hex')

export const sameText = (a, b) => timingSafeEqual(Buffer.from(sha256(a)), Buffer.from(sha256(b)))

export async function hashPassword(password) {
  const salt = randomBytes(16)
  const key = await scryptAsync(password, salt, 64)
  return `${salt.toString('hex')}:${key.toString('hex')}`
}

export async function checkPassword(password, stored) {
  const [salt, key] = stored.split(':').map((part) => Buffer.from(part, 'hex'))
  return timingSafeEqual(await scryptAsync(password, salt, 64), key)
}

// No banco fica só o resumo do token: quem ler o banco não consegue entrar com ele.
export async function startSession(db, res, adminId, secure) {
  const token = randomBytes(32).toString('base64url')
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000)
  await db.query('DELETE FROM sessions WHERE expires_at < now()')
  await db.query('INSERT INTO sessions (token_hash, admin_id, expires_at) VALUES ($1, $2, $3)', [
    sha256(token),
    adminId,
    expires.toISOString(),
  ])
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'strict', secure, expires, path: '/' })
}

export async function endSession(db, req, res) {
  const token = readToken(req)
  if (token) await db.query('DELETE FROM sessions WHERE token_hash = $1', [sha256(token)])
  res.clearCookie(COOKIE, { path: '/' })
}

export async function currentAdmin(db, req) {
  const token = readToken(req)
  if (!token) return null
  const [admin] = await db.query(
    `SELECT admins.id, admins.email FROM sessions
     JOIN admins ON admins.id = sessions.admin_id
     WHERE token_hash = $1 AND expires_at > now()`,
    [sha256(token)]
  )
  return admin ?? null
}

function readToken(req) {
  const match = (req.headers.cookie ?? '').match(new RegExp(`(?:^|; )${COOKIE}=([\\w-]+)`))
  return match?.[1]
}
