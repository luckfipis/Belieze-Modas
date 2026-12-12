import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import express from 'express'
import { ipKeyGenerator, rateLimit } from 'express-rate-limit'
import { DEFAULT_SITE, imagesOf, parseSite, upgradeSite } from '../shared/site.js'
import { checkPassword, currentAdmin, endSession, hashPassword, sameText, startSession } from './auth.js'
import { prepareImage } from './images.js'

const MIN_PASSWORD = 10

// Usado quando o e-mail não existe, para a resposta demorar o mesmo tempo.
const DUMMY_HASH = await hashPassword('ninguem')

export function createApp({ db, secure = false, setupCode = '', requireSetupCode = false, trustProxy = 0, clientIpHeader = '', distDir }) {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', trustProxy)
  app.use((req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN' })
    next()
  })

  const json = express.json({ limit: '50kb' })
  const jsonSite = express.json({ limit: '2mb' }) // cabe o catálogo inteiro
  const limitLogin = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    // Sem o IP certo, todos os visitantes dividiriam o mesmo limite de tentativas.
    keyGenerator: (req) => ipKeyGenerator((clientIpHeader && req.get(clientIpHeader)) || req.ip),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Muitas tentativas. Espere 15 minutos e tente de novo.' },
  })

  async function requireAdmin(req, res, next) {
    req.admin = await currentAdmin(db, req)
    if (!req.admin) return res.status(401).json({ error: 'Entre de novo para continuar.' })
    next()
  }

  async function currentSite() {
    const [row] = await db.query('SELECT data FROM site_versions ORDER BY id DESC LIMIT 1')
    return row ? upgradeSite(row.data) : DEFAULT_SITE
  }

  async function hasAdmin() {
    return (await db.query('SELECT 1 FROM admins LIMIT 1')).length > 0
  }

  // A hospedagem chama este endereço para saber se o servidor está de pé.
  app.get('/api/saude', (req, res) => res.json({ ok: true }))

  // Loja

  app.get('/api/site', async (req, res) => {
    res.set('Cache-Control', 'no-cache').json(await currentSite())
  })

  // Com /pequena no fim, vem a versão leve, para as listas de peças.
  app.get(['/api/images/:id', '/api/images/:id/pequena'], async (req, res) => {
    const column = req.path.endsWith('/pequena') ? 'COALESCE(small, data)' : 'data'
    const [image] = /^\d{1,9}$/.test(req.params.id)
      ? await db.query(`SELECT ${column} AS data FROM images WHERE id = $1`, [Number(req.params.id)])
      : []
    if (!image) return res.status(404).end()
    // Uma foto nunca muda depois de enviada, então o navegador pode guardar para sempre.
    res.set('Cache-Control', 'public, max-age=31536000, immutable').type('webp').send(Buffer.from(image.data))
  })

  // Acesso ao painel

  app.get('/api/admin/me', async (req, res) => {
    const admin = await currentAdmin(db, req)
    if (admin) return res.json({ email: admin.email })
    const needsSetup = !(await hasAdmin())
    res.json({ needsSetup, needsCode: needsSetup && requireSetupCode })
  })

  // Só funciona enquanto não existe nenhum acesso criado.
  app.post('/api/admin/setup', limitLogin, json, async (req, res) => {
    const { email, password, code } = readStrings(req.body)
    if (await hasAdmin()) return res.status(409).json({ error: 'O acesso já foi criado. Entre com e-mail e senha.' })
    if (requireSetupCode && (!setupCode || !sameText(code, setupCode))) {
      return res.status(403).json({ error: 'Código de instalação incorreto.' })
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Digite um e-mail válido.' })
    if (password.length < MIN_PASSWORD) {
      return res.status(400).json({ error: `A senha precisa ter pelo menos ${MIN_PASSWORD} letras ou números.` })
    }
    const [admin] = await db.query('INSERT INTO admins (email, password_hash) VALUES ($1, $2) RETURNING id', [
      email.toLowerCase(),
      await hashPassword(password),
    ])
    await startSession(db, res, admin.id, secure)
    res.status(201).json({ email: email.toLowerCase() })
  })

  app.post('/api/admin/login', limitLogin, json, async (req, res) => {
    const { email, password } = readStrings(req.body)
    const [admin] = await db.query('SELECT * FROM admins WHERE email = $1', [email.toLowerCase()])
    const valid = await checkPassword(password, admin?.password_hash ?? DUMMY_HASH)
    if (!admin || !valid) return res.status(401).json({ error: 'E-mail ou senha incorretos.' })
    await startSession(db, res, admin.id, secure)
    res.json({ email: admin.email })
  })

  app.post('/api/admin/logout', async (req, res) => {
    await endSession(db, req, res)
    res.status(204).end()
  })

  // Edição

  app.post(
    '/api/admin/images',
    requireAdmin,
    express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '25mb' }),
    async (req, res) => {
      if (!Buffer.isBuffer(req.body)) return res.status(415).json({ error: 'Escolha uma foto JPG, PNG ou WebP.' })
      let image
      try {
        image = await prepareImage(req.body)
      } catch (err) {
        console.error('Foto recusada:', err.message)
        return res.status(400).json({ error: 'Não conseguimos abrir essa foto. Tente outra.' })
      }
      const [row] = await db.query('INSERT INTO images (data, small) VALUES ($1, $2) RETURNING id', [
        image.data,
        image.small,
      ])
      res.status(201).json({ image: `/api/images/${row.id}`, tone: image.tone })
    }
  )

  app.put('/api/admin/site', requireAdmin, jsonSite, async (req, res) => {
    const { site, error } = parseSite(req.body)
    if (error) return res.status(400).json({ error })
    const ids = [...new Set(imagesOf(site).map((image) => Number(image.split('/').pop())))]
    const found = await db.query('SELECT id FROM images WHERE id = ANY($1::int[])', [ids])
    if (found.length < ids.length) {
      const missing = ids.find((id) => !found.some((row) => row.id === id))
      const product = site.products.find((p) => p.images.includes(`/api/images/${missing}`))
      return res.status(400).json({ error: product ? `Escolha de novo as fotos de “${product.name}”.` : 'Escolha a foto de novo.' })
    }
    await db.query('INSERT INTO site_versions (data) VALUES ($1)', [JSON.stringify(site)])
    res.json(site)
  })

  app.get('/api/admin/versions', requireAdmin, async (req, res) => {
    const rows = await db.query('SELECT id, data, published_at FROM site_versions ORDER BY id DESC LIMIT 20')
    const versions = rows.map((r) => ({ id: r.id, site: upgradeSite(r.data), publishedAt: r.published_at }))
    // O site original fecha a lista, para sempre dar para voltar ao começo.
    res.json([...versions, { id: 0, site: DEFAULT_SITE, publishedAt: null }])
  })

  app.use('/api', (req, res) => res.status(404).json({ error: 'Endereço não encontrado.' }))

  // Páginas

  app.get('/admin', (req, res) => res.redirect('/#/admin'))

  if (distDir && existsSync(join(distDir, 'index.html'))) {
    const html = readFileSync(join(distDir, 'index.html'), 'utf8')
    app.get(['/', '/index.html'], async (req, res) => {
      // O conteúdo já vai junto com a página, para a foto antiga não piscar antes da nova.
      const data = JSON.stringify(await currentSite()).replace(/</g, '\\u003c')
      const page = html.replace('</head>', () => `<script>window.__SITE__=${data}</script></head>`)
      res.set('Cache-Control', 'no-cache').type('html').send(page)
    })
    // O nome desses arquivos muda a cada versão, então o navegador pode guardar para sempre.
    app.use('/assets', express.static(join(distDir, 'assets'), { immutable: true, maxAge: '1y' }))
    app.use(express.static(distDir, { index: false }))
  }

  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err)
    if (err.type === 'entity.too.large') {
      const error = req.path.endsWith('/images') ? 'Essa foto é grande demais. O limite é 25 MB.' : 'O conteúdo é grande demais.'
      return res.status(413).json({ error })
    }
    if (err.status >= 400 && err.status < 500) return res.status(err.status).json({ error: 'Pedido inválido.' })
    console.error(err)
    res.status(500).json({ error: 'Algo deu errado no servidor. Tente de novo em instantes.' })
  })

  return app
}

function readStrings(body) {
  const text = (value) => (typeof value === 'string' ? value : '')
  return { email: text(body?.email).trim(), password: text(body?.password), code: text(body?.code).trim() }
}
