// Ofertas do tipo "3 peças = 25% OFF". Usado pela loja, pelo painel e pelo servidor.

export const OFFER_LIMITS = { offers: 10, min: [2, 10], percent: [1, 90] }

// each: true  = o desconto vale a cada grupo completo (com 4 peças, 3 ganham desconto)
//       false = a partir do mínimo, todas as peças da oferta ganham desconto
// categories: abas inteiras, incluindo as peças que entrarem depois. products: peças escolhidas uma a uma.
export const newOffer = () => ({
  id: Date.now(), min: 3, percent: 25, each: true, active: true, categories: [], products: [],
})

export const DEFAULT_OFFERS = [
  { ...newOffer(), id: 1, categories: ['vestidos', 'blusas', 'conjuntos'] },
]

export const offerTitle = ({ min, percent }) => `${min} peças = ${percent}% OFF`

export const offerRule = ({ min, percent, each }) =>
  each
    ? `A cada ${min} peças da oferta, ${percent}% de desconto nelas.`
    : `Leve ${min} peças da oferta ou mais e todas saem com ${percent}% de desconto.`

export const inOffer = (offer, product) =>
  offer.categories.includes(product.category) || offer.products.includes(product.id)

// "Válido em Vestidos e Blusas". Recebe só as abas e peças que aparecem na loja.
export function offerScope(offer, { categories, products }) {
  if (products.every((p) => inOffer(offer, p))) return 'Válido em todas as peças'
  const whole = categories.filter((c) => offer.categories.includes(c.id))
  const onlyWhole = products.every((p) => !inOffer(offer, p) || offer.categories.includes(p.category))
  if (!onlyWhole || whole.length > 3) return 'Válido em peças selecionadas'
  return `Válido em ${new Intl.ListFormat('pt-BR').format(whole.map((c) => c.name))}`
}

// Oferta pausada, ou sem nenhuma peça na loja, não existe para a cliente.
export const visibleOffers = (offers, products) =>
  offers.filter((o) => o.active && products.some((p) => inOffer(o, p)))

// Calcula a sacola. lines: [{ product, qty }]. Tudo em centavos.
// Cada peça entra em uma oferta só, e a de maior desconto vem primeiro. Dentro da oferta,
// as peças mais caras ganham o desconto antes, a favor da cliente.
export function priceCart(lines, offers) {
  const subtotal = lines.reduce((sum, l) => sum + l.product.price * l.qty, 0)
  const free = lines.map((l) => ({ product: l.product, qty: l.qty })).sort((a, b) => b.product.price - a.product.price)
  const discounts = []
  let next = null // a oferta mais perto de ser ganha: { offer, missing }

  for (const offer of offers.filter((o) => o.active).sort((a, b) => b.percent - a.percent)) {
    const pool = free.filter((l) => l.qty > 0 && inOffer(offer, l.product))
    const count = pool.reduce((sum, l) => sum + l.qty, 0)
    const loose = offer.each ? count % offer.min : count < offer.min ? count : 0
    if (loose && !next) next = { offer, missing: offer.min - loose }

    let toTake = count - loose
    if (!toTake) continue
    let amount = 0
    for (const line of pool) {
      const taken = Math.min(line.qty, toTake)
      line.qty -= taken
      toTake -= taken
      amount += line.product.price * taken
    }
    discounts.push({ offer, amount: Math.round((amount * offer.percent) / 100) })
  }

  return { subtotal, discounts, next, total: subtotal - discounts.reduce((sum, d) => sum + d.amount, 0) }
}

const within = (n, [min, max]) => Number.isInteger(n) && n >= min && n <= max

// Devolve { offers } ou { error, where }. Peças e abas que não existem mais saem da oferta.
export function parseOffers(input, { categories, products }) {
  if (!Array.isArray(input)) return { error: 'Recarregue a página e tente de novo.' }
  if (input.length > OFFER_LIMITS.offers) {
    return { error: `O site pode ter no máximo ${OFFER_LIMITS.offers} ofertas.`, where: { tab: 'offers' } }
  }

  const offers = []
  for (const raw of input) {
    const fail = (error) => ({ error, where: { tab: 'offers', item: raw?.id } })
    const { id, min, percent } = raw ?? {}
    if (!Number.isSafeInteger(id) || id < 1 || offers.some((o) => o.id === id)) {
      return fail('Apague esta oferta e crie de novo.')
    }
    if (!within(min, OFFER_LIMITS.min)) {
      return fail(`A quantidade de peças da oferta vai de ${OFFER_LIMITS.min.join(' a ')}.`)
    }
    if (!within(percent, OFFER_LIMITS.percent)) {
      return fail(`O desconto da oferta vai de ${OFFER_LIMITS.percent.join('% a ')}%.`)
    }
    if (!Array.isArray(raw.categories) || !Array.isArray(raw.products)) return fail('Escolha as peças da oferta.')
    const offer = {
      id, min, percent,
      each: raw.each === true,
      active: raw.active === true,
      categories: categories.filter((c) => raw.categories.includes(c.id)).map((c) => c.id),
      products: products.filter((p) => raw.products.includes(p.id)).map((p) => p.id),
    }
    if (offer.active && !offer.categories.length && !offer.products.length) return fail('Escolha as peças da oferta.')
    offers.push(offer)
  }
  return { offers }
}
