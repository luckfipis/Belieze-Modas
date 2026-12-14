import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import sharp from 'sharp'
import { DEFAULT_SITE, publicSite } from '../shared/site.js'
import { createApp } from './app.js'
import { openDb } from './db.js'
import { passwordProblem } from './security.js'

// Cada teste aqui foi um ataque que funcionava antes da correção.

const LOGIN = { email: 'dona@belieze.test', password: 'girafa-janela-sabonete' }
let db, server, base, cookie
let visitor = 0

// Cada chamada parece vir de um visitante diferente, como em um ataque com muitas máquinas.
const call = (method, path, body, headers = {}) =>
  fetch(base + path, {
    method,
    headers: {
      'CF-Connecting-IP': `198.51.100.${++visitor % 250}`,
      ...(body && !Buffer.isBuffer(body) && { 'Content-Type': 'application/json' }),
      ...headers,
    },
    body: !body || Buffer.isBuffer(body) ? body : JSON.stringify(body),
  })
const asAdmin = (method, path, body, headers) => call(method, path, body, { Cookie: cookie, ...headers })
const cookiesOf = (res) => res.headers.getSetCookie().map((c) => c.split(';')[0])

before(async () => {
  db = await openDb({})
  const app = createApp({ db, secure: true, clientIpHeader: 'CF-Connecting-IP' })
  server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)) })
  base = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  server.close()
  server.closeAllConnections()
  await db.close()
})

test('senha fácil de adivinhar é recusada', () => {
  for (const bad of ['curta', '1234567890', 'Belieze2026!', 'senha123456', 'aaaaaaaaaaaa', 'maria.lima2026', 'x'.repeat(201)]) {
    assert.ok(passwordProblem(bad, 'maria.lima@x.test'), bad)
  }
  assert.equal(passwordProblem(LOGIN.password, LOGIN.email), null)
})

test('vários pedidos ao mesmo tempo criam um acesso só', async () => {
  const all = await Promise.all([1, 2, 3, 4, 5].map(() => call('POST', '/api/admin/setup', LOGIN)))
  assert.deepEqual(all.map((r) => r.status).sort(), [201, 409, 409, 409, 409])
  const cookies = all.find((r) => r.status === 201).headers.getSetCookie()
  for (const c of cookies) assert.match(c, /^__Host-.*Path=\/.*HttpOnly; Secure; SameSite=Strict$/)
  cookie = cookies.map((c) => c.split(';')[0]).join('; ')
})

test('outro site não usa a sessão da dona', async () => {
  for (const headers of [{ Origin: 'https://mal.example' }, { Origin: 'null' }, { 'Sec-Fetch-Site': 'cross-site' }]) {
    assert.equal((await asAdmin('PUT', '/api/admin/site', DEFAULT_SITE, headers)).status, 403)
  }
  assert.equal((await asAdmin('PUT', '/api/admin/site', DEFAULT_SITE, { Origin: base })).status, 200)
})

test('o que está escondido, pausado ou só enviado não sai do painel', async () => {
  const photo = await sharp({ create: { width: 50, height: 50, channels: 3, background: '#fff' } }).png().toBuffer()
  const { image } = await (await asAdmin('POST', '/api/admin/images', photo, { 'Content-Type': 'image/png' })).json()
  const site = {
    ...DEFAULT_SITE,
    products: DEFAULT_SITE.products.map((p) => (p.id === 1 ? { ...p, name: 'Peça secreta', hidden: true, images: [image] } : p)),
    offers: [...DEFAULT_SITE.offers, { ...DEFAULT_SITE.offers[0], id: 2, percent: 66, active: false }],
    delivery: { ...DEFAULT_SITE.delivery, pickupInfo: 'Rascunho secreto' },
  }
  assert.equal((await asAdmin('PUT', '/api/admin/site', site)).status, 200)

  const shown = await (await call('GET', '/api/site')).text()
  for (const secret of ['Peça secreta', 'Rascunho secreto', '"percent":66']) assert.ok(!shown.includes(secret), secret)
  assert.equal((await call('GET', '/api/admin/site')).status, 401)
  assert.ok((await (await asAdmin('GET', '/api/admin/site')).text()).includes('Peça secreta'))

  assert.equal((await call('GET', image)).status, 404)
  const own = await asAdmin('GET', image)
  assert.equal(own.status, 200)
  assert.match(own.headers.get('cache-control'), /^private/)

  site.products[0].hidden = false
  await asAdmin('PUT', '/api/admin/site', site)
  assert.equal((await call('GET', image)).status, 200)
})

test('site público não aponta para oferta ou aba que não aparece', () => {
  const hidden = DEFAULT_SITE.categories.map((c) => ({ ...c, hidden: c.id === 'vestidos' }))
  const site = publicSite({ ...DEFAULT_SITE, categories: hidden, hero: { ...DEFAULT_SITE.hero, link: 'vestidos' } })
  assert.equal(site.hero.link, 'todos')
  assert.deepEqual(site.offers[0].categories, ['blusas', 'conjuntos'])
  assert.equal(publicSite({ ...DEFAULT_SITE, offers: [] }).hero.offer, null)
})

test('caracteres invisíveis não derrubam o servidor', async () => {
  for (const email of ['a\u0000b@x.test', '\ud800@x.test']) {
    assert.equal((await call('POST', '/api/admin/login', { email, password: 'x' })).status, 401)
  }
  assert.equal((await call('GET', '/api/pedidos/%00')).status, 404)
})

test('página só roda os próprios scripts', async () => {
  const headers = (await call('GET', '/api/site')).headers
  assert.match(headers.get('content-security-policy'), /script-src 'self';/)
  assert.ok(headers.get('strict-transport-security'))
  assert.equal(headers.get('referrer-policy'), 'same-origin')
  assert.equal((await asAdmin('GET', '/api/admin/versions')).headers.get('cache-control'), 'no-store')
})

test('trocar a senha tira os outros aparelhos do painel', async () => {
  const thief = cookiesOf(await call('POST', '/api/admin/login', LOGIN)).join('; ')
  const change = (password, next) => asAdmin('POST', '/api/admin/password', { password, next })
  assert.equal((await change('errada', 'cadeira-nuvem-abacate')).status, 400)
  assert.equal((await change(LOGIN.password, '1234567890')).status, 400)
  const done = await change(LOGIN.password, 'cadeira-nuvem-abacate')
  assert.equal(done.status, 200)
  assert.equal((await call('GET', '/api/admin/site', undefined, { Cookie: thief })).status, 401)
  cookie = cookiesOf(done).join('; ')
  assert.equal((await asAdmin('GET', '/api/admin/site')).status, 200)
  assert.equal((await call('POST', '/api/admin/login', LOGIN)).status, 401)
  LOGIN.password = 'cadeira-nuvem-abacate'
})

test('ataque com muitas máquinas é barrado, e a dona entra no aparelho dela', async () => {
  const seen = []
  for (let i = 0; i < 55; i++) seen.push((await call('POST', '/api/admin/login', { ...LOGIN, password: `chute-${i}` })).status)
  assert.equal(seen.at(-1), 429)
  assert.equal((await call('POST', '/api/admin/login', LOGIN)).status, 429)
  assert.equal((await asAdmin('POST', '/api/admin/login', LOGIN)).status, 200)
})
