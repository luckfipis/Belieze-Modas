import assert from 'node:assert/strict'
import { test } from 'node:test'
import { offerScope, parseOffers, priceCart, visibleOffers } from '../shared/offers.js'

const vestido = { id: 1, category: 'vestidos', price: 20000 }
const blusa = { id: 2, category: 'blusas', price: 10000 }
const calca = { id: 3, category: 'calcas', price: 15000 }
const line = (product, qty = 1) => ({ product, qty })
const offer = (change) => ({
  id: 1, min: 3, percent: 25, each: true, active: true, categories: ['vestidos', 'blusas'], products: [], ...change,
})
const catalog = {
  categories: [{ id: 'vestidos', name: 'Vestidos' }, { id: 'blusas', name: 'Blusas' }, { id: 'calcas', name: 'Calças' }],
  products: [vestido, blusa, calca],
}

test('abaixo do mínimo não há desconto, e a sacola diz quantas faltam', () => {
  const cart = priceCart([line(vestido), line(blusa), line(calca, 5)], [offer()])
  assert.equal(cart.total, cart.subtotal)
  assert.equal(cart.next.missing, 1)
})

test('peça de fora da oferta não conta nem ganha desconto', () => {
  const cart = priceCart([line(calca), line(vestido, 2), line(blusa)], [offer()])
  assert.equal(cart.subtotal, 65000)
  assert.equal(cart.discounts[0].amount, 12500) // 25% de 500,00
  assert.equal(cart.total, 52500)
  assert.equal(cart.next, null)
})

test('a cada 3: com 4 peças, as 3 mais caras ganham desconto', () => {
  const cart = priceCart([line(blusa, 2), line(vestido, 2)], [offer()])
  assert.equal(cart.discounts[0].amount, 12500)
  assert.equal(cart.next.missing, 2)
  assert.equal(priceCart([line(blusa, 6)], [offer()]).total, 45000)
})

test('a partir de 3: com 4 peças, todas ganham desconto', () => {
  const cart = priceCart([line(blusa, 2), line(vestido, 2)], [offer({ each: false })])
  assert.equal(cart.discounts[0].amount, 15000)
  assert.equal(cart.next, null)
})

test('descontos não somam na mesma peça: vale o maior', () => {
  const small = offer({ id: 2, min: 2, percent: 10 })
  const three = priceCart([line(blusa, 3)], [small, offer()])
  assert.deepEqual(three.discounts.map((d) => [d.offer.percent, d.amount]), [[25, 7500]])
  const two = priceCart([line(blusa, 2)], [small, offer()])
  assert.deepEqual(two.discounts.map((d) => [d.offer.percent, d.amount]), [[10, 2000]])
  const five = priceCart([line(blusa, 5)], [small, offer()])
  assert.equal(five.total, 50000 - 7500 - 2000)
})

test('oferta pausada não vale, e o total fecha em centavos inteiros', () => {
  assert.equal(priceCart([line(blusa, 3)], [offer({ active: false })]).total, 30000)
  const odd = priceCart([line({ ...blusa, price: 9990 }, 3)], [offer()])
  assert.equal(odd.total, 22477) // 299,70 menos 74,93
  assert.deepEqual(priceCart([], [offer()]), { subtotal: 0, discounts: [], next: null, total: 0 })
})

test('texto diz onde a oferta vale', () => {
  assert.equal(offerScope(offer(), catalog), 'Válido em Vestidos e Blusas')
  assert.equal(offerScope(offer({ products: [3] }), catalog), 'Válido em todas as peças')
  assert.equal(offerScope(offer({ categories: [], products: [1] }), catalog), 'Válido em peças selecionadas')
  assert.equal(visibleOffers([offer({ categories: ['vestidos'] })], [calca]).length, 0)
})

test('oferta com problema é recusada; aba e peça apagadas saem dela', () => {
  for (const bad of [
    undefined,
    [null],
    [offer({ min: 1 })],
    [offer({ min: 2.5 })],
    [offer({ percent: 0 })],
    [offer({ percent: 100 })],
    [offer({ percent: '25' })],
    [offer({ categories: [] })],
    [offer({ categories: ['apagada'] })],
    [offer({ products: undefined })],
    [offer(), offer()],
  ]) {
    assert.ok(parseOffers(bad, catalog).error, JSON.stringify(bad))
  }
  const { offers } = parseOffers([offer({ categories: ['vestidos', 'apagada'], products: [2, 99], lixo: 1 })], catalog)
  assert.deepEqual(offers, [offer({ categories: ['vestidos'], products: [2] })])
})
