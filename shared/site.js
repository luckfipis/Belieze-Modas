import { DEFAULT_CATALOG, isImage, parseCatalog, slug, visibleCatalog } from './catalog.js'
import { DEFAULT_DELIVERY, isEmail, parseDelivery } from './checkout.js'
import { DEFAULT_OFFERS, parseOffers, visibleOffers } from './offers.js'

// Conteúdo que a dona da loja edita no painel. Usado pela loja, pelo painel e pelo servidor.

export const DEFAULT_SITE = {
  hero: {
    image: null, // null = foto que vem com o site (src/assets/promo-banner.webp)
    focusX: 46, // ponto da foto que nunca pode ser cortado, em %
    focusY: 6,
    tone: 'dark', // cor do logo e do menu por cima da foto
    offer: 1, // id da oferta que aparece na foto; null = o texto abaixo
    title: 'Nova coleção',
    subtitle: '',
    button: 'Aproveitar',
    link: 'todos', // 'todos' ou o id de uma aba
  },
  home: {
    title: 'Roupa para o dia a dia e para sair',
    text: 'Vestidos, blusas, calças e conjuntos femininos. Veja a coleção e escolha o seu tamanho.',
  },
  info: {
    exchanges: 'Em até 7 dias',
    payment: 'PIX e cartão',
    company: '',
    address: '',
    email: '',
    whatsapp: '',
  },
  ...DEFAULT_CATALOG,
  offers: DEFAULT_OFFERS,
  delivery: DEFAULT_DELIVERY,
}

// label aparece no painel e nas mensagens de erro.
export const FIELDS = {
  hero: {
    title: { label: 'Título', max: 40, required: true },
    subtitle: { label: 'Frase abaixo do título', max: 90 },
    button: { label: 'Texto do botão', max: 24, required: true },
  },
  home: {
    title: { label: 'Frase de boas-vindas', max: 60, required: true },
    text: { label: 'Texto ao lado da frase', max: 200 },
  },
  info: {
    exchanges: { label: 'Trocas', max: 60, required: true },
    payment: { label: 'Formas de pagamento', max: 60, required: true },
    company: { label: 'Nome da empresa e CNPJ', max: 80 },
    address: { label: 'Endereço da loja', max: 80 },
    email: { label: 'E-mail para as clientes', max: 80 },
    whatsapp: { label: 'WhatsApp com DDD', max: 20 },
  },
}

// Completa o que foi publicado antes de existirem peças, abas, ofertas, entrega e contato no painel.
// Naquela época o botão da foto guardava o nome da aba ("Calças"), não o id ("calcas").
export function upgradeSite(saved) {
  const site = { ...DEFAULT_SITE, offers: [], ...saved }
  return {
    ...site,
    hero: { offer: null, ...site.hero, link: slug(site.hero.link) },
    info: { ...DEFAULT_SITE.info, ...site.info },
  }
}

// O botão da foto não pode levar para uma aba apagada ou escondida.
export function repairLink(site) {
  const valid = site.hero.link === 'todos' || site.categories.some((c) => c.id === site.hero.link && !c.hidden)
  return valid ? site : { ...site, hero: { ...site.hero, link: 'todos' } }
}

// O site sem nada que a dona escondeu ou pausou. É só isto que sai do servidor para quem visita.
export function publicSite(site) {
  const shown = visibleCatalog(site)
  const categories = shown.categories.map((c) => c.id)
  const products = shown.products.map((p) => p.id)
  const offers = visibleOffers(site.offers, shown.products).map((o) => ({
    ...o,
    categories: o.categories.filter((id) => categories.includes(id)),
    products: o.products.filter((id) => products.includes(id)),
  }))
  const { ship, pickup, days, pickupInfo } = site.delivery
  return repairLink({
    ...site,
    hero: { ...site.hero, offer: offers.some((o) => o.id === site.hero.offer) ? site.hero.offer : null },
    categories: shown.categories,
    products: site.products.filter((p) => products.includes(p.id)),
    offers,
    delivery: { ...site.delivery, days: ship ? days : '', pickupInfo: pickup ? pickupInfo : '' },
  })
}

// Todas as fotos enviadas que o site usa.
export const imagesOf = (site) => [site.hero.image, ...site.products.flatMap((p) => p.images)].filter(Boolean)

const percent = (n) => typeof n === 'number' && n >= 0 && n <= 100

// Devolve { site } só com os campos conhecidos, ou { error, where }: uma frase para mostrar
// na tela e a tela do painel onde está o problema.
export function parseSite(input) {
  const site = { hero: {}, home: {}, info: {} }

  for (const [section, fields] of Object.entries(FIELDS)) {
    for (const [name, { label, max, required }] of Object.entries(fields)) {
      const where = { tab: section === 'hero' ? 'hero' : 'texts' }
      const raw = input?.[section]?.[name]
      if (typeof raw !== 'string') return { error: `Preencha o campo “${label}”.`, where }
      const value = raw.trim()
      if (required && !value) return { error: `Preencha o campo “${label}”.`, where }
      if (value.length > max) return { error: `“${label}” pode ter no máximo ${max} letras.`, where }
      site[section][name] = value
    }
  }

  const { email, whatsapp } = site.info
  if (email && !isEmail(email)) return { error: 'Confira o e-mail para as clientes.', where: { tab: 'texts' } }
  if (whatsapp && !/^(55)?\d{10,11}$/.test(whatsapp.replace(/\D/g, ''))) {
    return { error: 'Confira o WhatsApp. Escreva com o DDD.', where: { tab: 'texts' } }
  }

  const catalog = parseCatalog(input)
  if (catalog.error) return catalog
  const { offers, ...offerProblem } = parseOffers(input.offers, catalog)
  if (!offers) return offerProblem
  const { delivery, ...deliveryProblem } = parseDelivery(input.delivery)
  if (!delivery) return deliveryProblem

  const where = { tab: 'hero' }
  const { image, focusX, focusY, tone, link } = input.hero
  if (image !== null && !isImage(image)) return { error: 'Escolha a foto de novo.', where }
  if (!percent(focusX) || !percent(focusY)) return { error: 'Toque na foto para marcar o ponto principal.', where }
  if (tone !== 'dark' && tone !== 'light') return { error: 'Escolha a foto de novo.', where }
  if (link !== 'todos' && !catalog.categories.some((c) => c.id === link && !c.hidden)) {
    return { error: 'Escolha para onde o botão leva.', where }
  }

  const offer = offers.some((o) => o.id === input.hero.offer) ? input.hero.offer : null
  Object.assign(site.hero, { image, focusX, focusY, tone, link, offer })
  return { site: { ...site, ...catalog, offers, delivery } }
}
