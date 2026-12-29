import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import sharp from 'sharp'
import { newCategory, newProduct, visibleCatalog } from '../shared/catalog.js'
import { DEFAULT_SITE, parseSite, publicSite, repairLink, upgradeSite } from '../shared/site.js'
import { createApp } from './app.js'
import { openDb } from './db.js'

const LOGIN = { email: 'teste@belieze.test', password: 'senha-de-teste' }
let db, server, base, cookie

const listen = (app) => new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)) })
const urlOf = (s) => `http://127.0.0.1:${s.address().port}`

function call(method, path, body, headers = {}) {
  const raw = Buffer.isBuffer(body)
  return fetch(base + path, {
    method,
    headers: { ...(body && !raw && { 'Content-Type': 'application/json' }), ...(cookie && { Cookie: cookie }), ...headers },
    body: raw || !body ? body : JSON.stringify(body),
  })
}

const photo = (background, format = 'jpeg') =>
  sharp({ create: { width: 3000, height: 1500, channels: 3, background } }).toFormat(format).toBuffer()

before(async () => {
  db = await openDb({})
  server = await listen(createApp({ db }))
  base = urlOf(server)
})

after(async () => {
  server.close()
  server.closeAllConnections()
  await db.close()
})

test('sem nada publicado, a loja recebe o conteúdo padrão', async () => {
  assert.deepEqual(await (await call('GET', '/api/site')).json(), publicSite(DEFAULT_SITE))
})

test('sem login ninguém edita', async () => {
  assert.equal((await call('PUT', '/api/admin/site', DEFAULT_SITE)).status, 401)
  assert.equal((await call('GET', '/api/admin/versions')).status, 401)
  assert.equal((await call('POST', '/api/admin/images', await photo('#fff'), { 'Content-Type': 'image/jpeg' })).status, 401)
})

test('primeiro acesso: cria uma vez só e recusa senha curta', async () => {
  assert.equal((await (await call('GET', '/api/admin/me')).json()).needsSetup, true)
  assert.equal((await call('POST', '/api/admin/setup', { ...LOGIN, password: 'curta' })).status, 400)

  const res = await call('POST', '/api/admin/setup', LOGIN)
  assert.equal(res.status, 201)
  const set = res.headers.get('set-cookie')
  assert.match(set, /HttpOnly/)
  assert.match(set, /SameSite=Strict/)
  cookie = set.split(';')[0]

  assert.equal((await call('POST', '/api/admin/setup', LOGIN)).status, 409)
  assert.equal((await (await call('GET', '/api/admin/me')).json()).email, LOGIN.email)
})

test('em produção, o primeiro acesso exige o código de instalação', async () => {
  const other = await openDb({})
  const run = async (setupCode, code) => {
    const s = await listen(createApp({ db: other, requireSetupCode: true, setupCode }))
    const res = await fetch(urlOf(s) + '/api/admin/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...LOGIN, code }),
    })
    s.close()
    s.closeAllConnections()
    return res.status
  }
  assert.equal(await run('', ''), 403)
  assert.equal(await run('certo', 'errado'), 403)
  assert.equal(await run('certo', 'certo'), 201)
  await other.close()
})

test('foto é reduzida, convertida e define a cor do logo', async () => {
  const send = async (color) =>
    (await call('POST', '/api/admin/images', await photo(color), { 'Content-Type': 'image/jpeg' })).json()
  assert.equal((await send('#111')).tone, 'light')
  const { image, tone } = await send('#eee')
  assert.equal(tone, 'dark')

  const res = await call('GET', image)
  assert.equal(res.headers.get('content-type'), 'image/webp')
  const sizeOf = async (r) => {
    const meta = await sharp(Buffer.from(await r.arrayBuffer())).metadata()
    return [meta.format, meta.width, meta.height]
  }
  assert.deepEqual(await sizeOf(res), ['webp', 2400, 1200])
  assert.deepEqual(await sizeOf(await call('GET', `${image}/pequena`)), ['webp', 800, 400])
})

test('arquivo que não é foto é recusado', async () => {
  const bad = await call('POST', '/api/admin/images', Buffer.from('oi'), { 'Content-Type': 'image/jpeg' })
  assert.equal(bad.status, 400)
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>')
  assert.equal((await call('POST', '/api/admin/images', svg, { 'Content-Type': 'image/jpeg' })).status, 400)
  assert.equal((await call('POST', '/api/admin/images', svg, { 'Content-Type': 'image/svg+xml' })).status, 415)
})

test('publicar muda a loja e guarda a versão anterior', async () => {
  const edit = (title) => ({ ...DEFAULT_SITE, hero: { ...DEFAULT_SITE.hero, title }, lixo: 'x' })
  await call('PUT', '/api/admin/site', edit('Primeira'))
  assert.equal((await call('PUT', '/api/admin/site', edit('  Segunda '))).status, 200)

  const site = await (await call('GET', '/api/site')).json()
  assert.equal(site.hero.title, 'Segunda')
  assert.equal(site.lixo, undefined)

  const versions = await (await call('GET', '/api/admin/versions')).json()
  assert.deepEqual(versions.map((v) => v.site.hero.title), ['Segunda', 'Primeira', DEFAULT_SITE.hero.title])
})

test('conteúdo inválido não é publicado e explica o motivo', async () => {
  const hero = (change) => ({ ...DEFAULT_SITE, hero: { ...DEFAULT_SITE.hero, ...change } })
  for (const bad of [
    hero({ title: ' ' }),
    hero({ title: 'x'.repeat(41) }),
    hero({ image: 'https://outro.site/foto.jpg' }),
    hero({ image: '/api/images/99999' }),
    hero({ image: 5 }),
    hero({ focusX: 200 }),
    hero({ link: 'javascript:alert(1)' }),
    { hero: null },
    [],
  ]) {
    const res = await call('PUT', '/api/admin/site', bad)
    assert.equal(res.status, 400, JSON.stringify(bad).slice(0, 80))
    assert.ok((await res.json()).error)
  }
  assert.equal((await (await call('GET', '/api/site')).json()).hero.title, 'Segunda')
})

test('peças e abas são publicadas e a loja recebe', async () => {
  const { image } = await (
    await call('POST', '/api/admin/images', await photo('#ccc'), { 'Content-Type': 'image/jpeg' })
  ).json()
  const praia = newCategory('Moda Praia', DEFAULT_SITE.categories)
  assert.equal(praia.id, 'moda-praia')
  const maio = {
    ...newProduct(praia.id),
    name: ' Maiô Sol ',
    price: 12990,
    images: [image],
    sizes: [{ name: '40' }, { name: 'M', soldOut: true }, { name: '38' }],
  }
  const site = { ...DEFAULT_SITE, categories: [praia, ...DEFAULT_SITE.categories], products: [maio, ...DEFAULT_SITE.products] }
  assert.equal((await call('PUT', '/api/admin/site', site)).status, 200)

  const saved = await (await call('GET', '/api/site')).json()
  assert.equal(saved.categories[0].name, 'Moda Praia')
  assert.equal(saved.products[0].name, 'Maiô Sol')
  assert.deepEqual(saved.products[0].sizes, [
    { name: 'M', soldOut: true },
    { name: '38', soldOut: false },
    { name: '40', soldOut: false },
  ])
})

test('peça ou aba com problema não é publicada', async () => {
  const product = (change) => ({ ...DEFAULT_SITE, products: [{ ...DEFAULT_SITE.products[0], ...change }] })
  const tabs = (...categories) => ({ ...DEFAULT_SITE, products: [], categories })
  const size = (name) => ({ name, soldOut: false })
  for (const bad of [
    product({ name: '' }),
    product({ price: 0 }),
    product({ price: 10.5 }),
    product({ price: '10' }),
    product({ category: 'nao-existe' }),
    product({ sizes: [] }),
    product({ sizes: [size('M'), size('M')] }),
    product({ images: ['https://outro.site/foto.jpg'] }),
    product({ images: ['/api/images/99999'] }),
    product({ id: 'x' }),
    { ...DEFAULT_SITE, products: [DEFAULT_SITE.products[0], DEFAULT_SITE.products[0]] },
    { ...DEFAULT_SITE, products: [null] },
    { ...DEFAULT_SITE, products: undefined },
    tabs(),
    tabs({ id: 'a', name: '' }),
    tabs({ id: 'todos', name: 'Todos' }),
    tabs({ id: 'a', name: 'Calças' }, { id: 'b', name: 'calcas' }),
    { ...tabs({ id: 'a', name: 'A', hidden: true }), hero: { ...DEFAULT_SITE.hero, link: 'a' } },
  ]) {
    const res = await call('PUT', '/api/admin/site', bad)
    assert.equal(res.status, 400, JSON.stringify(bad.products ?? bad).slice(0, 200))
    assert.ok((await res.json()).error)
  }
})

test('oferta é publicada, e a foto não aponta para oferta apagada', async () => {
  const put = async (change) => (await call('PUT', '/api/admin/site', { ...DEFAULT_SITE, ...change })).json()
  assert.equal((await put({})).hero.offer, 1)
  assert.equal((await put({ offers: [] })).hero.offer, null)
  const bad = await call('PUT', '/api/admin/site', { ...DEFAULT_SITE, offers: [{ ...DEFAULT_SITE.offers[0], percent: 100 }] })
  assert.equal(bad.status, 400)
})

test('site publicado antes das peças ganha o catálogo padrão, sem oferta', async () => {
  const { home, info } = DEFAULT_SITE
  const { offer, ...hero } = DEFAULT_SITE.hero
  await db.query('INSERT INTO site_versions (data) VALUES ($1)', [
    JSON.stringify({ hero: { ...hero, title: 'Antigo', link: 'Calças' }, home, info }),
  ])
  const site = await (await call('GET', '/api/site')).json()
  assert.equal(site.hero.title, 'Antigo')
  assert.equal(site.hero.link, 'calcas')
  assert.equal(site.products.length, DEFAULT_SITE.products.length)
  assert.deepEqual([site.offers, site.hero.offer], [[], null])
  assert.equal((await call('PUT', '/api/admin/site', site)).status, 200)
})

test('esconder uma aba esconde as peças dela', () => {
  const categories = DEFAULT_SITE.categories.map((c) => ({ ...c, hidden: c.id === 'vestidos' }))
  const shown = visibleCatalog({ ...DEFAULT_SITE, categories })
  assert.equal(shown.categories.length, 3)
  assert.ok(shown.products.length && shown.products.every((p) => p.category !== 'vestidos'))
  const site = { ...DEFAULT_SITE, categories, hero: { ...DEFAULT_SITE.hero, link: 'vestidos' } }
  assert.equal(repairLink(site).hero.link, 'todos')
})

test('sair encerra a sessão; senha errada é bloqueada depois de 10 tentativas', async () => {
  await call('POST', '/api/admin/logout')
  assert.equal((await call('PUT', '/api/admin/site', DEFAULT_SITE)).status, 401)
  cookie = undefined

  assert.equal((await call('POST', '/api/admin/login', { ...LOGIN, email: 'TESTE@belieze.test' })).status, 200)
  let last
  for (let i = 0; i < 11; i++) last = (await call('POST', '/api/admin/login', { ...LOGIN, password: 'errada' })).status
  assert.equal(last, 429)
})

test('na hospedagem, o limite de tentativas é por visitante', async () => {
  const s = await listen(createApp({ db, clientIpHeader: 'CF-Connecting-IP' }))
  const attempt = async (ip) => {
    const res = await fetch(urlOf(s) + '/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
      body: JSON.stringify({ ...LOGIN, password: 'senha-errada' }),
    })
    return res.status
  }
  for (let i = 0; i < 10; i++) assert.equal(await attempt('203.0.113.1'), 401)
  assert.equal(await attempt('203.0.113.1'), 429)
  assert.equal(await attempt('203.0.113.2'), 401)
  s.close()
  s.closeAllConnections()
})

test('dados de contato: opcionais, conferidos e vazios no que foi publicado antes deles', () => {
  const info = (extra) => parseSite({ ...DEFAULT_SITE, info: { ...DEFAULT_SITE.info, ...extra } })
  assert.equal(info({}).error, undefined)
  assert.equal(info({ email: 'loja@exemplo.test', whatsapp: '(11) 98888-7777' }).error, undefined)
  assert.equal(info({ whatsapp: '+55 11 98888-7777' }).error, undefined)
  assert.match(info({ email: 'loja' }).error, /e-mail/)
  assert.match(info({ whatsapp: '98888-7777' }).error, /WhatsApp/)

  const old = upgradeSite({ ...DEFAULT_SITE, info: { exchanges: '7 dias', payment: 'PIX' } })
  assert.equal(old.info.whatsapp, '')
  assert.equal(parseSite(old).error, undefined)
})

test('cada página tem nome, descrição e foto para o WhatsApp e o Google', async (t) => {
  const dist = mkdtempSync(join(tmpdir(), 'belieze-'))
  writeFileSync(join(dist, 'index.html'), '<head><title>Belieze</title></head>')
  const pages = await openDb({})
  const [first, second, ...others] = DEFAULT_SITE.products
  const site = {
    ...DEFAULT_SITE,
    hero: { ...DEFAULT_SITE.hero, image: '/api/images/9' },
    products: [
      { ...first, name: 'Vestido "Sol" </title><script>$&', description: '', images: ['/api/images/7', '/api/images/8'] },
      { ...second, hidden: true },
      ...others,
    ],
  }
  await pages.query('INSERT INTO site_versions (data) VALUES ($1)', [JSON.stringify(site)])
  const s = await listen(createApp({ db: pages, siteUrl: 'https://loja.test', distDir: dist }))
  t.after(async () => {
    s.close()
    s.closeAllConnections()
    await pages.close()
    rmSync(dist, { recursive: true })
  })
  const open = async (path) => {
    const res = await fetch(urlOf(s) + path)
    return { status: res.status, html: await res.text(), csp: res.headers.get('content-security-policy') }
  }

  const piece = await open(`/produto/${first.id}?fbclid=1`)
  assert.equal(piece.status, 200)
  assert.ok(piece.html.includes('<title>Vestido &#34;Sol&#34; &#60;/title&#62;&#60;script&#62;$&#38; | Belieze</title>'))
  assert.ok(piece.html.includes('<meta property="og:image" content="https://loja.test/api/images/7/pequena" />'))
  assert.equal(piece.html.match(/<script/g).length, 1)
  assert.ok(piece.csp.includes(`'nonce-${piece.html.match(/nonce="([^"]+)"/)[1]}'`))

  const home = await open('/')
  assert.ok(home.html.includes('/api/images/9/pequena'))
  assert.ok(!home.html.includes('noindex'))
  assert.match((await open('/catalogo/calcas')).html, /<title>Calças \| Belieze/)
  assert.match((await open('/oferta/1')).html, /<title>3 peças = 25% OFF/)
  for (const path of ['/pedido/abc', '/admin', '/Admin/', '/carrinho']) {
    const page = await open(path)
    assert.equal(page.status, 200, path)
    assert.ok(page.html.includes('noindex'), path)
  }
  for (const path of ['/nada', `/produto/${second.id}`, '/produto/1/2', '/catalogo/nada', '/constructor', '/assets/velho.js', '/api/nada']) {
    assert.equal((await open(path)).status, 404, path)
  }
  assert.equal((await open('/produto/%zz')).status, 400)
})
