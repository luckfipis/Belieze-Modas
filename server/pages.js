import { slug } from '../shared/catalog.js'
import { offerRule, offerTitle } from '../shared/offers.js'

const DESCRIPTION = 'Vestidos, blusas, calças e conjuntos femininos.'
const TITLES = { buscar: 'Buscar', carrinho: 'Sacola', finalizar: 'Finalizar compra', privacidade: 'Privacidade', admin: 'Painel' }
const PRIVATE = ['buscar', 'carrinho', 'finalizar', 'pedido', 'admin'] // o Google não precisa mostrar

// Só a loja sabe desenhar a página, mas o WhatsApp e o Google leem isto antes. `site` é o que a cliente pode ver.
function describe(site, [page = '', id, ...rest]) {
  page = page.toLowerCase()
  if (!page) return {}
  if (rest.length) return null
  if (id === undefined) return Object.hasOwn(TITLES, page) ? { title: TITLES[page], hidden: PRIVATE.includes(page) } : null
  if (page === 'pedido') return { title: 'Seu pedido', hidden: true }
  if (page === 'catalogo') {
    if (id === 'todos') return { title: 'Todas as peças' }
    const category = site.categories.find((c) => c.id === slug(id))
    return category ? { title: category.name } : null
  }
  if (page === 'oferta') {
    const offer = site.offers.find((o) => String(o.id) === id)
    return offer ? { title: offerTitle(offer), description: offerRule(offer) } : null
  }
  if (page === 'produto') {
    const product = site.products.find((p) => String(p.id) === id)
    // Sem o preço: o WhatsApp guarda este texto, e um preço antigo enganaria a cliente.
    return product ? { title: product.name, description: product.description, image: product.images[0] } : null
  }
  return null
}

const escape = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

// Troca o <title> do index.html pelo cabeçalho da página pedida. Devolve { status, html }.
// `parts` são os pedaços do endereço: /produto/1 = ['produto', '1'].
export function renderPage(html, { site, siteUrl, parts, nonce }) {
  const page = describe(site, parts)
  const { title, description, image = site.hero.image, hidden } = page ?? { title: 'Página não encontrada', hidden: true }
  const fullTitle = escape(title ? `${title} | Belieze` : 'Belieze | Moda feminina')
  const text = escape(description || DESCRIPTION)
  const head = [
    `<title>${fullTitle}</title>`,
    `<meta name="description" content="${text}" />`,
    `<meta property="og:title" content="${fullTitle}" />`,
    `<meta property="og:description" content="${text}" />`,
    siteUrl && image && `<meta property="og:image" content="${siteUrl}${image}/pequena" />`,
    hidden && '<meta name="robots" content="noindex" />',
    // O conteúdo já vai junto com a página, para a foto antiga não piscar antes da nova.
    `<script nonce="${nonce}">window.__SITE__=${JSON.stringify(site).replace(/</g, '\\u003c')}</script>`,
  ]
  return { status: page ? 200 : 404, html: html.replace(/<title>.*?<\/title>/, () => head.filter(Boolean).join('\n    ')) }
}
