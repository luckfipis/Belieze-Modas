import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { after, before, test } from 'node:test'
import { buildOrder, DEFAULT_DELIVERY, isCpf, parseBuyer, parseDelivery, shippingFor } from '../shared/checkout.js'
import { DEFAULT_SITE } from '../shared/site.js'
import { createApp } from './app.js'
import { openDb } from './db.js'
import { createMercadoPago } from './mercadopago.js'
import { deleteUnpaid } from './orders.js'

const DELIVERY = { ship: true, price: 2000, freeFrom: 50000, days: '5 a 10 dias', pickup: true, pickupInfo: 'Rua A, 1' }
const BUYER = {
  customer: { name: 'Maria da Silva', email: 'maria@exemplo.test', phone: '(11) 98888-7777', cpf: '529.982.247-25' },
  kind: 'entrega',
  address: { cep: '01001-000', street: 'Praça da Sé', number: '1', complement: '', district: 'Sé', city: 'São Paulo', state: 'SP' },
}
// Vestidos 1 e 2 e blusa 3: 18990 + 21990 + 9990 = 50970, menos 25% = 38227 (desconto de 12743).
const LINES = [1, 2, 3].map((id) => ({ id, size: 'M', qty: 1 }))
const TOTAL = 38227 + 2000

// Mercado Pago de mentira: guarda o que a loja mandou e devolve os pagamentos combinados no teste.
const mp = { preferences: [], payments: [], down: false }
let db, mpServer, server, base, cookie

const listen = (handler) => new Promise((resolve) => { const s = handler.listen(0, '127.0.0.1', () => resolve(s)) })
const urlOf = (s) => `http://127.0.0.1:${s.address().port}`

const call = (method, path, body) =>
  fetch(base + path, {
    method,
    headers: { ...(body && { 'Content-Type': 'application/json' }), ...(cookie && { Cookie: cookie }) },
    body: body && JSON.stringify(body),
  })

const buy = (change) => call('POST', '/api/pedidos', { ...BUYER, lines: LINES, total: TOTAL, ...change })
const newOrder = async () => (await (await buy()).json()).token
const statusOf = async (token) => (await (await call('GET', `/api/pedidos/${token}`)).json()).status
const notify = (id) => call('POST', `/api/pagamentos/aviso?data.id=${id}&type=payment`, { type: 'payment', data: { id } })

let nextId = 1000
function pay(token, status = 'approved', cents = TOTAL) {
  const payment = {
    id: nextId++, external_reference: token, status, currency_id: 'BRL', transaction_amount: cents / 100, payment_type_id: 'bank_transfer',
  }
  mp.payments.push(payment)
  return payment
}

before(async () => {
  mpServer = await listen(
    createServer(async (req, res) => {
      let body = ''
      for await (const chunk of req) body += chunk
      const url = new URL(req.url, 'http://mp')
      const send = (status, data) => res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(data))
      if (mp.down) return send(500, {})
      if (req.headers.authorization !== 'Bearer TEST-chave') return send(401, {})
      if (url.pathname === '/checkout/preferences') {
        mp.preferences.push(JSON.parse(body))
        return send(201, { init_point: 'https://mp.test/pagar' })
      }
      if (url.pathname === '/v1/payments/search') {
        return send(200, { results: mp.payments.filter((p) => p.external_reference === url.searchParams.get('external_reference')) })
      }
      const found = mp.payments.find((p) => url.pathname === `/v1/payments/${p.id}`)
      send(found ? 200 : 404, found ?? {})
    })
  )
  db = await openDb({})
  const payments = createMercadoPago({ token: 'TEST-chave', siteUrl: 'https://loja.test', api: urlOf(mpServer) })
  server = await listen(createApp({ db, payments }))
  base = urlOf(server)
  await db.query('INSERT INTO site_versions (data) VALUES ($1)', [JSON.stringify({ ...DEFAULT_SITE, delivery: DELIVERY })])
})

after(async () => {
  for (const s of [server, mpServer]) {
    s.close()
    s.closeAllConnections()
  }
  await db.close()
})

test('entrega: grátis a partir do valor, e retirada não paga', () => {
  assert.equal(shippingFor(DELIVERY, 'entrega', 49999), 2000)
  assert.equal(shippingFor(DELIVERY, 'entrega', 50000), 0)
  assert.equal(shippingFor(DELIVERY, 'retirada', 100), 0)
  assert.equal(shippingFor({ ...DELIVERY, freeFrom: 0 }, 'entrega', 999999), 2000)
  assert.ok(parseDelivery(DEFAULT_DELIVERY).delivery)
  assert.equal(parseDelivery({ ...DELIVERY, days: ' ' }).where.tab, 'delivery')
  assert.ok(parseDelivery({ ...DELIVERY, price: -1 }).error)
})

test('dados da cliente são conferidos, e o erro aponta o campo', () => {
  const wrong = (part, change) => parseBuyer({ ...BUYER, [part]: { ...BUYER[part], ...change } }, DELIVERY).field
  assert.equal(parseBuyer(BUYER, DELIVERY).customer.phone, '11988887777')
  assert.equal(parseBuyer(BUYER, DELIVERY).address.cep, '01001000')
  assert.equal(wrong('customer', { name: 'Maria' }), 'name')
  assert.equal(wrong('customer', { email: 'maria@' }), 'email')
  assert.equal(wrong('customer', { phone: '98888-7777' }), 'phone')
  assert.equal(wrong('customer', { cpf: '111.111.111-11' }), 'cpf')
  assert.equal(wrong('address', { cep: '123' }), 'cep')
  assert.equal(wrong('address', { state: 'XX' }), 'state')
  assert.equal(parseBuyer({ ...BUYER, kind: 'retirada', address: null }, DELIVERY).address, null)
  assert.equal(parseBuyer({ ...BUYER, kind: 'retirada' }, { ...DELIVERY, pickup: false }).field, 'kind')
  assert.equal(parseBuyer(undefined, DELIVERY).field, 'name')
  assert.ok(isCpf('52998224725') && !isCpf('52998224724'))
})

test('peça escondida, esgotada ou com quantidade errada não entra no pedido', () => {
  const site = { ...DEFAULT_SITE, delivery: DELIVERY }
  const change = (c) => ({ ...site, products: site.products.map((p) => (p.id === 1 ? { ...p, ...c } : p)) })
  const line = [{ id: 1, size: 'M', qty: 1 }]
  assert.ok(buildOrder(site, line, 'entrega').order)
  assert.ok(buildOrder(change({ hidden: true }), line, 'entrega').error)
  assert.ok(buildOrder(change({ sizes: [{ name: 'M', soldOut: true }] }), line, 'entrega').error)
  for (const qty of [0, -1, 1.5, 21, '1']) assert.ok(buildOrder(site, [{ ...line[0], qty }], 'entrega').error)
  assert.ok(buildOrder(site, [line[0], line[0]], 'entrega').error)
  assert.ok(buildOrder(site, [], 'entrega').error)
})

test('a cobrança usa o preço do servidor, com desconto e entrega', async () => {
  assert.equal((await buy({ total: 100 })).status, 409)
  assert.equal(mp.preferences.length, 0)

  const res = await buy()
  assert.equal(res.status, 201)
  const { token, payUrl } = await res.json()
  assert.equal(payUrl, 'https://mp.test/pagar')
  const [p] = mp.preferences
  assert.deepEqual(p.items.map((i) => i.unit_price), [382.27, 20])
  assert.equal(p.external_reference, token)
  assert.equal(p.back_urls.success, `https://loja.test/pedido/${token}`)
  assert.equal(p.notification_url, 'https://loja.test/api/pagamentos/aviso?source_news=webhooks')

  const text = await (await call('GET', `/api/pedidos/${token}`)).text()
  assert.equal(JSON.parse(text).status, 'new')
  for (const secret of ['52998224725', 'maria@', 'Praça da Sé', '98888']) assert.ok(!text.includes(secret))
  assert.equal((await call('GET', '/api/pedidos/nao-existe')).status, 404)
})

test('sem Mercado Pago ou sem entrega, a loja não aceita pedido', async () => {
  const off = await listen(createApp({ db }))
  const res = await fetch(urlOf(off) + '/api/pedidos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
  assert.equal(res.status, 503)
  off.close()
  off.closeAllConnections()
  assert.equal(createMercadoPago({ token: 'depois' }), null)

  const count = async () => (await db.query('SELECT count(*)::int AS n FROM orders'))[0].n
  const before = await count()
  mp.down = true
  assert.equal((await buy()).status, 502)
  mp.down = false
  assert.equal(await count(), before)
})

test('aviso do Mercado Pago marca como pago, e aviso falso não muda nada', async () => {
  const token = await newOrder()
  assert.equal((await notify(999999)).status, 200)
  await notify(pay(token, 'approved', TOTAL - 1).id) // pagou menos
  await notify(pay('outro-pedido').id)
  mp.payments = mp.payments.filter((p) => p.external_reference !== token)
  assert.equal(await statusOf(token), 'new')

  const payment = pay(token)
  await notify(payment.id)
  await notify(payment.id) // o Mercado Pago repete avisos
  assert.equal(await statusOf(token), 'approved')

  // Uma tentativa antiga recusada chega atrasada e não desfaz o pagamento.
  await notify(pay(token, 'rejected').id)
  assert.equal(await statusOf(token), 'approved')

  payment.status = 'refunded'
  await notify(payment.id)
  assert.equal(await statusOf(token), 'refunded')
})

test('sem aviso, abrir a página do pedido já descobre o pagamento', async () => {
  const token = await newOrder()
  pay(token, 'rejected')
  assert.equal(await statusOf(token), 'rejected')
  pay(token)
  await db.query('UPDATE orders SET checked_at = NULL')
  assert.equal(await statusOf(token), 'approved')
})

test('painel: só com login, só envia pedido pago e avisa pagamento em dobro', async () => {
  assert.equal((await call('GET', '/api/admin/orders')).status, 401)
  assert.equal((await call('PUT', '/api/admin/orders/1', { done: true })).status, 401)
  const login = await call('POST', '/api/admin/setup', { email: 'teste@belieze.test', password: 'senha-de-teste' })
  cookie = login.headers.get('set-cookie').split(';')[0]

  const token = await newOrder()
  const find = async () => {
    const { orders } = await (await call('GET', '/api/admin/orders')).json()
    const [{ id }] = await db.query('SELECT id FROM orders WHERE token = $1', [token])
    return orders.find((o) => o.id === id)
  }
  const { id } = await find()
  assert.equal((await call('PUT', `/api/admin/orders/${id}`, { done: true })).status, 409)

  await notify(pay(token).id)
  const extra = pay(token)
  await notify(extra.id)
  const paid = await find()
  assert.equal(paid.address.street, 'Praça da Sé')
  assert.equal(paid.extraPaymentId, String(extra.id))
  extra.status = 'refunded'
  await notify(extra.id)
  assert.equal((await find()).extraPaymentId, null)
  assert.equal((await find()).status, 'approved')

  const sent = await (await call('PUT', `/api/admin/orders/${id}`, { done: true, tracking: ' AB123 ' })).json()
  assert.ok(sent.doneAt)
  const seen = await (await call('GET', `/api/pedidos/${token}`)).json()
  assert.deepEqual([seen.done, seen.tracking], [true, 'AB123'])
  const undone = await (await call('PUT', `/api/admin/orders/${id}`, { done: false })).json()
  assert.equal(undone.doneAt, null)
})

test('pedido não pago com mais de 30 dias é apagado; pago fica', async () => {
  const [old, waiting, paid] = [await newOrder(), await newOrder(), await newOrder()]
  await notify(pay(paid).id)
  await db.query(`UPDATE orders SET created_at = now() - interval '31 days' WHERE token = ANY($1::text[])`, [[old, waiting, paid]])
  await db.query(`UPDATE orders SET payment_status = 'pending' WHERE token = $1`, [waiting])
  await deleteUnpaid(db)
  const rows = await db.query('SELECT token FROM orders WHERE token = ANY($1::text[])', [[old, waiting, paid]])
  assert.deepEqual(rows.map((r) => r.token), [paid])
})
