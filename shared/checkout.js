// Entrega e fechamento do pedido. Usado pela loja, pelo painel e pelo servidor.
import { visibleCatalog } from './catalog.js'
import { offerTitle, priceCart } from './offers.js'

// Começa tudo desligado: enquanto a dona não disser como entrega, ninguém consegue finalizar a compra.
export const DEFAULT_DELIVERY = {
  ship: false,
  price: 0, // centavos; 0 = entrega grátis
  freeFrom: 0, // a partir deste valor em peças, já com desconto, a entrega sai grátis; 0 = nunca
  days: '',
  pickup: false,
  pickupInfo: '',
}

export const DELIVERY_FIELDS = {
  days: { label: 'Prazo de entrega', max: 60 },
  pickupInfo: { label: 'Endereço e horário para retirar', max: 200 },
}

export const ORDER_LIMITS = { lines: 50, qty: 20 }

const text = (value) => (typeof value === 'string' ? value.trim() : '')
const digits = (value) => text(value).replace(/\D/g, '')
const cents = (value, max) => Number.isInteger(value) && value >= 0 && value <= max

// Devolve { delivery } ou { error, where }, como as outras partes do site.
export function parseDelivery(input) {
  const fail = (error) => ({ error, where: { tab: 'delivery' } })
  if (!input || typeof input !== 'object') return fail('Recarregue a página e tente de novo.')
  const { price, freeFrom } = input
  if (!cents(price, 100_000)) return fail('O valor da entrega vai até R$ 1.000,00.')
  if (!cents(freeFrom, 9_999_999)) return fail('Confira o valor para a entrega grátis.')
  const delivery = { ship: input.ship === true, price, freeFrom, pickup: input.pickup === true }
  for (const [name, { label, max }] of Object.entries(DELIVERY_FIELDS)) {
    delivery[name] = text(input[name])
    if (delivery[name].length > max) return fail(`“${label}” pode ter no máximo ${max} letras.`)
  }
  if (delivery.ship && !delivery.days) return fail('Escreva o prazo de entrega.')
  if (delivery.pickup && !delivery.pickupInfo) return fail('Escreva o endereço e o horário para retirar.')
  return { delivery }
}

export const canDeliver = ({ ship, pickup }) => ship || pickup

// `goods` é o valor das peças, já com desconto.
export function shippingFor({ price, freeFrom }, kind, goods) {
  if (kind === 'retirada' || (freeFrom && goods >= freeFrom)) return 0
  return price
}

export const STATES = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
]

// autoComplete deixa o celular preencher sozinho.
export const CUSTOMER_FIELDS = {
  name: { label: 'Nome completo', max: 80, autoComplete: 'name' },
  email: { label: 'E-mail', max: 120, type: 'email', autoComplete: 'email' },
  phone: { label: 'Celular com DDD', max: 20, type: 'tel', autoComplete: 'tel-national' },
  cpf: { label: 'CPF', max: 14, inputMode: 'numeric' },
}

export const ADDRESS_FIELDS = {
  cep: { label: 'CEP', max: 9, inputMode: 'numeric', autoComplete: 'postal-code' },
  street: { label: 'Rua', max: 120, autoComplete: 'address-line1' },
  number: { label: 'Número', max: 12 },
  complement: { label: 'Complemento', max: 60, optional: true, autoComplete: 'address-line2' },
  district: { label: 'Bairro', max: 60, autoComplete: 'address-level3' },
  city: { label: 'Cidade', max: 60, autoComplete: 'address-level2' },
  state: { label: 'Estado', max: 2, autoComplete: 'address-level1' },
}

export const isEmail = (value) => /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(value)

export function isCpf(value) {
  const n = digits(value)
  if (n.length !== 11 || /^(\d)\1+$/.test(n)) return false
  const check = (length) => {
    let sum = 0
    for (let i = 0; i < length; i++) sum += Number(n[i]) * (length + 1 - i)
    return ((sum * 10) % 11) % 10 === Number(n[length])
  }
  return check(9) && check(10)
}

function readFields(fields, input) {
  const values = {}
  for (const [name, { label, max, optional }] of Object.entries(fields)) {
    values[name] = text(input?.[name]).replace(/\s+/g, ' ')
    if (!values[name] && !optional) return { error: `Preencha o campo “${label}”.`, field: name }
    if (values[name].length > max) return { error: `“${label}” pode ter no máximo ${max} letras.`, field: name }
  }
  return { values }
}

// Devolve { customer, kind, address } ou { error, field }: a frase e o campo onde está o problema.
export function parseBuyer(input, delivery) {
  const person = readFields(CUSTOMER_FIELDS, input?.customer)
  if (person.error) return person
  const customer = person.values
  if (!/\S\s+\S/.test(customer.name)) return { error: 'Escreva o nome e o sobrenome.', field: 'name' }
  if (!isEmail(customer.email)) return { error: 'Confira o e-mail.', field: 'email' }
  customer.phone = digits(customer.phone).replace(/^55(?=\d{10,11}$)/, '')
  if (!/^[1-9]\d(9\d{8}|[2-5]\d{7})$/.test(customer.phone)) return { error: 'Confira o celular, com DDD.', field: 'phone' }
  if (!isCpf(customer.cpf)) return { error: 'Confira o CPF.', field: 'cpf' }
  customer.cpf = digits(customer.cpf)

  const kind = input.kind
  if (kind === 'retirada' && delivery.pickup) return { customer, kind, address: null }
  if (kind !== 'entrega' || !delivery.ship) return { error: 'Escolha como quer receber.', field: 'kind' }

  const place = readFields(ADDRESS_FIELDS, input.address)
  if (place.error) return place
  const address = place.values
  address.cep = digits(address.cep)
  if (address.cep.length !== 8) return { error: 'Confira o CEP.', field: 'cep' }
  if (!STATES.includes(address.state)) return { error: 'Escolha o estado.', field: 'state' }
  return { customer, kind, address }
}

// Monta o pedido com os preços do site publicado, nunca com os que vieram do navegador.
// Devolve { order } ou { error }.
export function buildOrder(site, lines, kind) {
  if (!Array.isArray(lines) || !lines.length) return { error: 'Sua sacola está vazia.' }
  if (lines.length > ORDER_LIMITS.lines) return { error: 'São muitas peças para um pedido só. Divida em dois.' }
  const { products } = visibleCatalog(site)
  const cart = []
  for (const line of lines) {
    const product = products.find((p) => p.id === line?.id)
    if (!product) return { error: 'Uma peça da sua sacola não está mais à venda.' }
    if (!product.sizes.some((s) => s.name === line.size && !s.soldOut)) {
      return { error: `${product.name} no tamanho escolhido acabou.` }
    }
    if (cart.some((c) => c.product === product && c.size === line.size)) return { error: 'Confira as peças da sacola.' }
    if (!Number.isInteger(line.qty) || line.qty < 1 || line.qty > ORDER_LIMITS.qty) {
      return { error: `Cada pedido pode ter até ${ORDER_LIMITS.qty} unidades da mesma peça.` }
    }
    cart.push({ product, size: line.size, qty: line.qty })
  }

  const { subtotal, discounts, total: goods } = priceCart(cart, site.offers)
  const shipping = shippingFor(site.delivery, kind, goods)
  return {
    order: {
      // Cópia do que foi comprado: mudar a peça no painel depois não muda o pedido.
      items: cart.map(({ product: { id, name, price, images }, size, qty }) => ({
        id, name, size, qty, price, image: images[0] ?? null,
      })),
      discounts: discounts.map(({ offer, amount }) => ({ title: offerTitle(offer), amount })),
      subtotal, shipping,
      total: goods + shipping,
    },
  }
}

// Situação do pagamento, guardada em orders.payment_status.
export const PAYMENT_STATUS = {
  new: 'Não pago',
  pending: 'Aguardando o pagamento',
  rejected: 'Pagamento recusado',
  approved: 'Pago',
  refunded: 'Dinheiro devolvido',
}

export const PAYMENT_METHOD = {
  bank_transfer: 'PIX',
  credit_card: 'Cartão de crédito',
  debit_card: 'Cartão de débito',
  account_money: 'Saldo do Mercado Pago',
}
