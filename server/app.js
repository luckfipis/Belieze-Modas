import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import express from 'express'
import { ipKeyGenerator, rateLimit } from 'express-rate-limit'
import { buildOrder, canDeliver, parseBuyer } from '../shared/checkout.js'
import { DEFAULT_SITE, imagesOf, parseSite, publicSite, upgradeSite } from '../shared/site.js'
import { checkPassword, createAuth, hashPassword, sameText } from './auth.js'
import { prepareImage } from './images.js'
import { applyPayment, createOrder, refreshOrder } from './orders.js'
import { allowInlineScript, cleanJson, passwordProblem, protectHeaders, refuseOtherSites } from './security.js'

// Usado quando o e-mail não existe, para a resposta demorar o mesmo tempo.
const DUMMY_HASH = await hashPassword('ninguem')

export function createApp({
  db,
  payments = null, // null = a loja ainda não recebe pagamentos
  secure = false,
  setupCode = '',
  requireSetupCode = false,
  trustProxy = 0,
  clientIpHeader = '',
  siteUrl = '',
  distDir,
}) {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', trustProxy)
  app.use(protectHeaders(secure))

  const auth = createAuth(db, secure)
  const json = express.json({ limit: '50kb', reviver: cleanJson })
  const jsonSite = express.json({ limit: '2mb', reviver: cleanJson }) // cabe o catálogo inteiro
  const limiter = (options) =>
    rateLimit({
      windowMs: 15 * 60 * 1000,
      // Sem o IP certo, todos os visitantes dividiriam o mesmo limite de tentativas.
      keyGenerator: (req) => ipKeyGenerator((clientIpHeader && req.get(clientIpHeader)) || req.ip),
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: 'Muitas tentativas. Espere 15 minutos e tente de novo.' },
      ...options,
    })
  const limitLogin = limiter({ limit: 10, skipSuccessfulRequests: true })
  // Quem ataca com muitos endereços ao mesmo tempo escapa do limite acima. Este soma todos.
  const limitStrangers = limiter({
    limit: 50,
    skipSuccessfulRequests: true,
    keyGenerator: () => 'todos',
    skip: (req) => auth.isKnownDevice(req),
  })
  const limitOrders = limiter({ limit: 20 })
  const limitNotices = limiter({ limit: 300 })
  const busy = { windowMs: 5 * 60 * 1000, message: { error: 'Muitos acessos seguidos. Espere alguns minutos.' } }
  // Folgados, porque muitas clientes de celular podem dividir o mesmo endereço da operadora.
  const limitImages = limiter({ ...busy, limit: 5000 })
  const limitApi = limiter({ ...busy, limit: 1500, skip: (req) => req.path.startsWith('/images/') })
  app.use('/api', limitApi, refuseOtherSites)
  app.use('/api/admin', (req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })

  async function requireAdmin(req, res, next) {
    req.admin = await auth.currentAdmin(req)
    if (!req.admin) return res.status(401).json({ error: 'Entre de novo para continuar.' })
    next()
  }

  // Tudo o que a dona vê no painel, inclusive o que está escondido.
  async function currentSite() {
    const [row] = await db.query('SELECT data FROM site_versions ORDER BY id DESC LIMIT 1')
    return row ? upgradeSite(row.data) : DEFAULT_SITE
  }

  // O que qualquer pessoa pode ver. Guardado até a próxima publicação, para aguentar muitas visitas.
  let shown = { version: null }
  async function shownSite() {
    const [{ version }] = await db.query('SELECT COALESCE(max(id), 0) AS version FROM site_versions')
    if (shown.version !== version) {
      const site = publicSite(await currentSite())
      shown = { version, site, images: new Set(imagesOf(site)) }
    }
    return shown
  }

  async function hasAdmin() {
    return (await db.query('SELECT 1 FROM admins LIMIT 1')).length > 0
  }

  // A hospedagem chama este endereço para saber se o servidor está de pé.
  app.get('/api/saude', (req, res) => res.json({ ok: true }))

  // Loja

  app.get('/api/site', async (req, res) => {
    res.set('Cache-Control', 'no-cache').json((await shownSite()).site)
  })

  // Com /pequena no fim, vem a versão leve, para as listas de peças.
  app.get(['/api/images/:id', '/api/images/:id/pequena'], limitImages, async (req, res) => {
    const column = req.path.endsWith('/pequena') ? 'COALESCE(small, data)' : 'data'
    // Foto que não está na loja só aparece para quem entrou no painel.
    const isPublic = (await shownSite()).images.has(`/api/images/${req.params.id}`)
    const allowed = isPublic || (await auth.currentAdmin(req)) !== null
    const [image] = allowed && /^\d{1,9}$/.test(req.params.id)
      ? await db.query(`SELECT ${column} AS data FROM images WHERE id = $1`, [Number(req.params.id)])
      : []
    if (!image) return res.status(404).end()
    // Uma foto nunca muda depois de enviada, então o navegador pode guardar para sempre.
    res.set('Cache-Control', `${isPublic ? 'public' : 'private'}, max-age=31536000, immutable`).type('webp').send(Buffer.from(image.data))
  })

  // Compra

  app.get('/api/pagamentos', (req, res) => res.set('Cache-Control', 'no-cache').json({ ready: payments !== null }))

  app.post('/api/pedidos', limitOrders, json, async (req, res) => {
    const site = await currentSite()
    if (!payments || !canDeliver(site.delivery)) {
      return res.status(503).json({ error: 'A loja ainda não está recebendo pedidos.' })
    }
    const { error, field, customer, kind, address } = parseBuyer(req.body, site.delivery)
    if (error) return res.status(400).json({ error, field })
    const { order, error: cartError } = buildOrder(site, req.body.lines, kind)
    // reload: a página da cliente está com peças ou preços antigos.
    if (cartError) return res.status(409).json({ error: cartError, reload: true })
    if (order.total !== req.body.total) {
      return res.status(409).json({ error: 'O preço mudou enquanto você comprava. Confira o novo total.', reload: true })
    }

    const saved = await createOrder(db, { order, customer, kind, address })
    try {
      const payUrl = await payments.createCheckout(saved)
      await db.query('UPDATE orders SET pay_url = $2 WHERE id = $1', [saved.id, payUrl])
      res.status(201).json({ token: saved.token, payUrl })
    } catch (err) {
      console.error(err)
      await db.query('DELETE FROM orders WHERE id = $1', [saved.id])
      res.status(502).json({ error: 'O Mercado Pago não respondeu. Nada foi cobrado. Tente de novo em instantes.' })
    }
  })

  // Quem tem o endereço do pedido vê a situação dele, mas não CPF, contato nem endereço de entrega.
  app.get('/api/pedidos/:token', async (req, res) => {
    const { token } = req.params
    if (!/^[\w-]{32}$/.test(token)) return res.status(404).json({ error: 'Não encontramos esse pedido.' })
    await refreshOrder(db, payments, token).catch((err) => console.error(err))
    const [o] = await db.query(
      `SELECT *, created_at > now() - interval '1 day' AS open FROM orders WHERE token = $1`,
      [token]
    )
    if (!o) return res.status(404).json({ error: 'Não encontramos esse pedido.' })
    const { id, items, discounts, subtotal, shipping, total, kind, tracking } = o
    const unpaid = o.payment_status === 'new' || o.payment_status === 'rejected'
    res.set('Cache-Control', 'no-store').json({
      id, items, discounts, subtotal, shipping, total, kind, tracking,
      status: o.payment_status,
      done: o.done_at !== null,
      pickupInfo: kind === 'retirada' ? (await currentSite()).delivery.pickupInfo : '',
      payUrl: unpaid && o.open ? o.pay_url : null,
    })
  })

  // Aviso do Mercado Pago. O que vem aqui só diz qual pagamento olhar: a situação e o valor
  // são sempre lidos direto do Mercado Pago, então um aviso falso não muda nada.
  app.post('/api/pagamentos/aviso', limitNotices, json, async (req, res) => {
    const id = String(req.query['data.id'] ?? req.body?.data?.id ?? '')
    const type = req.query.type ?? req.body?.type
    if (payments && type === 'payment' && /^\d{1,20}$/.test(id)) {
      const payment = await payments.getPayment(id)
      if (payment) await applyPayment(db, payment)
    }
    res.status(200).end()
  })

  // Acesso ao painel

  app.get('/api/admin/me', async (req, res) => {
    const admin = await auth.currentAdmin(req)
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
    const problem = passwordProblem(password, email)
    if (problem) return res.status(400).json({ error: problem })
    // O id fixo garante um acesso só, mesmo com dois pedidos no mesmo instante.
    const [admin] = await db.query(
      'INSERT INTO admins (id, email, password_hash) VALUES (1, $1, $2) ON CONFLICT DO NOTHING RETURNING *',
      [email.toLowerCase(), await hashPassword(password)]
    )
    if (!admin) return res.status(409).json({ error: 'O acesso já foi criado. Entre com e-mail e senha.' })
    await auth.startSession(res, admin)
    res.status(201).json({ email: email.toLowerCase() })
  })

  app.post('/api/admin/login', limitLogin, limitStrangers, json, async (req, res) => {
    const { email, password } = readStrings(req.body)
    const [admin] = await db.query('SELECT * FROM admins WHERE email = $1', [email.toLowerCase()])
    const valid = await checkPassword(password, admin?.password_hash ?? DUMMY_HASH)
    if (!admin || !valid) return res.status(401).json({ error: 'E-mail ou senha incorretos.' })
    await auth.startSession(res, admin)
    res.json({ email: admin.email })
  })

  // Trocar a senha também tira do painel todos os outros aparelhos.
  app.post('/api/admin/password', requireAdmin, limitLogin, json, async (req, res) => {
    const { password, next } = readStrings(req.body)
    if (!(await checkPassword(password, req.admin.password_hash))) {
      return res.status(400).json({ error: 'A senha atual não confere.' })
    }
    const problem = passwordProblem(next, req.admin.email)
    if (problem) return res.status(400).json({ error: problem })
    const [admin] = await db.query('UPDATE admins SET password_hash = $2 WHERE id = $1 RETURNING *', [
      req.admin.id,
      await hashPassword(next),
    ])
    await db.query('DELETE FROM sessions WHERE admin_id = $1', [admin.id])
    await auth.startSession(res, admin)
    res.json({ email: admin.email })
  })

  app.post('/api/admin/logout', async (req, res) => {
    await auth.endSession(req, res)
    res.status(204).end()
  })

  // Edição

  app.get('/api/admin/site', requireAdmin, async (req, res) => res.json(await currentSite()))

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

  // Pedidos no painel

  app.get('/api/admin/orders', requireAdmin, async (req, res) => {
    // Os que faltam enviar vêm primeiro, para nunca ficarem de fora do limite.
    const rows = await db.query(
      `SELECT * FROM orders ORDER BY (payment_status = 'approved' AND done_at IS NULL) DESC, id DESC LIMIT 300`
    )
    res.json({ ready: payments !== null, orders: rows.map(forPanel) })

    // Confere os não pagos recentes, caso algum aviso do Mercado Pago tenha se perdido.
    const recent = Date.now() - 2 * 24 * 60 * 60 * 1000
    const unpaid = rows.filter((o) => ['new', 'pending'].includes(o.payment_status) && new Date(o.created_at) > recent)
    for (const { token } of unpaid.slice(0, 10)) await refreshOrder(db, payments, token).catch((err) => console.error(err))
  })

  app.put('/api/admin/orders/:id', requireAdmin, json, async (req, res) => {
    const done = req.body?.done === true
    const tracking = typeof req.body?.tracking === 'string' ? req.body.tracking.trim().slice(0, 60) : ''
    const [row] = /^\d{1,9}$/.test(req.params.id)
      ? await db.query(
          `UPDATE orders SET done_at = CASE WHEN $2 THEN COALESCE(done_at, now()) END, tracking = $3
           WHERE id = $1 AND payment_status = 'approved' RETURNING *`,
          [Number(req.params.id), done, tracking]
        )
      : []
    if (!row) return res.status(409).json({ error: 'Só dá para enviar um pedido pago. Atualize a lista de pedidos.' })
    res.json(forPanel(row))
  })

  app.use('/api', (req, res) => res.status(404).json({ error: 'Endereço não encontrado.' }))

  // Páginas

  app.get('/admin', (req, res) => res.redirect('/#/admin'))
  // O Mercado Pago não aceita endereço com #, então a volta do pagamento passa por aqui.
  app.get('/pedido/:token', (req, res) => res.redirect(`/#/pedido/${encodeURIComponent(req.params.token)}`))
  // Quem digita o endereço sem o # chega na página certa, ou na de página não encontrada da loja.
  app.get(/^\/[\w/-]+$/, (req, res) => res.redirect(`/#${req.path}`))

  if (distDir && existsSync(join(distDir, 'index.html'))) {
    const html = readFileSync(join(distDir, 'index.html'), 'utf8')
    app.get(['/', '/index.html'], async (req, res) => {
      // O conteúdo já vai junto com a página, para a foto antiga não piscar antes da nova.
      const { site } = await shownSite()
      const data = JSON.stringify(site).replace(/</g, '\\u003c')
      // A foto que aparece quando alguém manda o link da loja no WhatsApp.
      const photo = siteUrl && site.hero.image ? `<meta property="og:image" content="${siteUrl}${site.hero.image}/pequena" />` : ''
      const page = html.replace('</head>', () => `${photo}<script nonce="${allowInlineScript(res)}">window.__SITE__=${data}</script></head>`)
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

const forPanel = (o) => ({
  id: o.id, items: o.items, discounts: o.discounts, subtotal: o.subtotal, shipping: o.shipping, total: o.total,
  customer: o.customer, kind: o.kind, address: o.address, tracking: o.tracking,
  status: o.payment_status, method: o.payment_method, paymentId: o.payment_id, extraPaymentId: o.extra_payment_id,
  createdAt: o.created_at, paidAt: o.paid_at, doneAt: o.done_at,
})

function readStrings(body) {
  const text = (value) => (typeof value === 'string' ? value : '')
  return { email: text(body?.email).trim(), password: text(body?.password), next: text(body?.next), code: text(body?.code).trim() }
}
