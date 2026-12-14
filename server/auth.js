import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scryptAsync = promisify(scrypt)
const DAY = 24 * 60 * 60 * 1000
const SESSION_DAYS = 30
const DEVICE_DAYS = 365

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

// Marca de um aparelho que já entrou. Muda quando a senha muda.
const deviceMark = (admin) => createHmac('sha256', admin.password_hash).update('aparelho').digest('base64url')

// `secure`: em produção o cookie só anda com HTTPS, e __Host- impede que outro
// endereço do mesmo domínio plante um cookie no lugar do nosso.
export function createAuth(db, secure) {
  const prefix = secure ? '__Host-' : ''
  const SESSION = `${prefix}belieze_sessao`
  const DEVICE = `${prefix}belieze_aparelho`
  const options = { httpOnly: true, sameSite: 'strict', secure, path: '/' }

  const read = (req, name) =>
    (req.headers.cookie ?? '')
      .split('; ')
      .find((c) => c.startsWith(`${name}=`))
      ?.slice(name.length + 1)

  return {
    // No banco fica só o resumo do token: quem ler o banco não consegue entrar com ele.
    async startSession(res, admin) {
      const token = randomBytes(32).toString('base64url')
      const expires = new Date(Date.now() + SESSION_DAYS * DAY)
      await db.query('DELETE FROM sessions WHERE expires_at < now()')
      await db.query('INSERT INTO sessions (token_hash, admin_id, expires_at) VALUES ($1, $2, $3)', [
        sha256(token),
        admin.id,
        expires.toISOString(),
      ])
      res.cookie(SESSION, token, { ...options, expires })
      res.cookie(DEVICE, deviceMark(admin), { ...options, maxAge: DEVICE_DAYS * DAY })
    },

    async endSession(req, res) {
      const token = read(req, SESSION)
      if (token) await db.query('DELETE FROM sessions WHERE token_hash = $1', [sha256(token)])
      res.clearCookie(SESSION, options)
    },

    async currentAdmin(req) {
      const token = read(req, SESSION)
      if (!token) return null
      const [admin] = await db.query(
        `SELECT admins.* FROM sessions
         JOIN admins ON admins.id = sessions.admin_id
         WHERE token_hash = $1 AND expires_at > now()`,
        [sha256(token)]
      )
      return admin ?? null
    },

    // A dona, no aparelho de sempre, continua entrando mesmo com alguém atacando o login.
    async isKnownDevice(req) {
      const mark = read(req, DEVICE)
      if (!mark) return false
      const admins = await db.query('SELECT password_hash FROM admins')
      return admins.some((admin) => sameText(mark, deviceMark(admin)))
    },
  }
}
