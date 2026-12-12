// Peças e abas do menu. Usado pela loja, pelo painel e pelo servidor.

export const LIMITS = { categories: 20, products: 500, photos: 8, sizes: 20 }

export const CATALOG_FIELDS = {
  category: { label: 'Nome da aba', max: 24 },
  product: {
    name: { label: 'Nome da peça', max: 60 },
    description: { label: 'Descrição', max: 300 },
  },
  size: { max: 8 },
}

// Na ordem em que aparecem para a cliente.
export const COMMON_SIZES = ['PP', 'P', 'M', 'G', 'GG', 'XGG', 'Único']

const grade = () => ['P', 'M', 'G', 'GG'].map((name) => ({ name, soldOut: false }))

// price é em centavos: 18990 = R$ 189,90.
const sample = (id, name, category, price, description) => ({
  id, name, category, price, description, sizes: grade(), images: [], hidden: false, featured: id <= 4,
})

export const DEFAULT_CATALOG = {
  categories: [
    { id: 'vestidos', name: 'Vestidos', hidden: false },
    { id: 'blusas', name: 'Blusas', hidden: false },
    { id: 'calcas', name: 'Calças', hidden: false },
    { id: 'conjuntos', name: 'Conjuntos', hidden: false },
  ],
  products: [
    sample(1, 'Vestido Aurora', 'vestidos', 18990, 'Vestido midi em viscose fluida, caimento leve.'),
    sample(2, 'Vestido Camélia', 'vestidos', 21990, 'Vestido de alcinha com fenda lateral discreta.'),
    sample(3, 'Blusa Folha', 'blusas', 9990, 'Blusa de manga longa em crepe, gola V.'),
    sample(4, 'Blusa Cropped', 'blusas', 7990, 'Cropped básico em malha canelada.'),
    sample(5, 'Calça Belieze', 'calcas', 15990, 'Calça pantalona de cintura alta.'),
    sample(6, 'Calça Alfaiataria', 'calcas', 17990, 'Calça reta em tecido de alfaiataria.'),
    sample(7, 'Conjunto Riviera', 'conjuntos', 22990, 'Conjunto de blusa e short no mesmo tecido.'),
    sample(8, 'Conjunto Essence', 'conjuntos', 20990, 'Conjunto de saia midi e cropped.'),
  ],
}

// "Calças" -> "calcas": compara textos com ou sem acento.
export const normalize = (text) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()

// "Moda Praia" -> "moda-praia", usado no endereço da aba.
export const slug = (text) => normalize(text).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

// O endereço nasce com a aba e não muda quando ela é renomeada, para links antigos continuarem valendo.
// "todos" já é o endereço de "Ver tudo".
export function newCategory(name, categories) {
  const base = slug(name) || 'aba'
  const taken = (id) => id === 'todos' || categories.some((c) => c.id === id)
  let id = base
  for (let n = 2; taken(id); n++) id = `${base}-${n}`
  return { id, name: name.trim(), hidden: false }
}

// O id vem do relógio para nunca repetir o de uma peça apagada, que ainda pode estar na sacola de alguém.
export const newProduct = (category) => ({
  id: Date.now(), name: '', category, price: 0, description: '', sizes: grade(), images: [], hidden: false, featured: false,
})

export const isSoldOut = (product) => product.sizes.every((s) => s.soldOut)

export function sortSizes(sizes) {
  const rank = ({ name }) => {
    const i = COMMON_SIZES.indexOf(name)
    if (i >= 0) return i
    return Number.isFinite(Number(name)) ? 100 + Number(name) : 1000
  }
  return [...sizes].sort((a, b) => rank(a) - rank(b))
}

// O que a cliente vê: esconder uma aba esconde também as peças dela.
export function visibleCatalog({ categories, products }) {
  const shown = categories.filter((c) => !c.hidden)
  const names = new Map(shown.map((c) => [c.id, c.name]))
  return {
    categories: shown,
    products: products
      .filter((p) => !p.hidden && names.has(p.category))
      .map((p) => ({ ...p, categoryName: names.get(p.category) })),
  }
}

export const isImage = (value) => typeof value === 'string' && /^\/api\/images\/\d{1,9}$/.test(value)

const text = (value) => (typeof value === 'string' ? value.trim() : '')

// Devolve { categories, products } só com os campos conhecidos, ou { error, where }.
// `where` diz ao painel qual tela abrir: { tab, item }.
export function parseCatalog(input) {
  const categories = []
  const products = []
  const inTabs = (error) => ({ error, where: { tab: 'categories' } })

  if (!Array.isArray(input?.categories) || !input.categories.length) return inTabs('Crie pelo menos uma aba.')
  if (input.categories.length > LIMITS.categories) return inTabs(`O menu pode ter no máximo ${LIMITS.categories} abas.`)
  for (const raw of input.categories) {
    const name = text(raw?.name)
    const id = text(raw?.id)
    if (!name) return inTabs('Escreva o nome da aba.')
    if (name.length > CATALOG_FIELDS.category.max) {
      return inTabs(`O nome da aba pode ter no máximo ${CATALOG_FIELDS.category.max} letras.`)
    }
    if (!id || id !== slug(id) || id === 'todos' || categories.some((c) => c.id === id)) {
      return inTabs(`Apague a aba “${name}” e crie de novo.`)
    }
    if (categories.some((c) => normalize(c.name) === normalize(name))) return inTabs(`Já existe uma aba chamada “${name}”.`)
    categories.push({ id, name, hidden: raw.hidden === true })
  }

  if (!Array.isArray(input.products)) return { error: 'Recarregue a página e tente de novo.' }
  if (input.products.length > LIMITS.products) return { error: `O site pode ter no máximo ${LIMITS.products} peças.` }
  for (const raw of input.products) {
    const { product, error } = parseProduct(raw, categories)
    if (error) return { error, where: { tab: 'products', item: raw?.id } }
    if (products.some((p) => p.id === product.id)) return { error: `A peça “${product.name}” está repetida.` }
    products.push(product)
  }

  return { categories, products }
}

function parseProduct(raw, categories) {
  const { product: fields, size: sizeField } = CATALOG_FIELDS
  const name = text(raw?.name)
  const description = text(raw?.description)
  if (!name) return { error: 'Escreva o nome da peça.' }
  if (name.length > fields.name.max) return { error: `O nome da peça pode ter no máximo ${fields.name.max} letras.` }
  if (description.length > fields.description.max) {
    return { error: `A descrição de “${name}” pode ter no máximo ${fields.description.max} letras.` }
  }
  const { id, price, category } = raw
  if (!Number.isSafeInteger(id) || id < 1) return { error: `Apague a peça “${name}” e cadastre de novo.` }
  if (!Number.isInteger(price) || price < 1 || price > 9_999_999) return { error: `Coloque o preço de “${name}”.` }
  if (!categories.some((c) => c.id === category)) return { error: `Escolha a aba de “${name}”.` }

  if (!Array.isArray(raw.sizes) || !raw.sizes.length) return { error: `Escolha os tamanhos de “${name}”.` }
  const sizes = raw.sizes.map((s) => ({ name: text(s?.name), soldOut: s?.soldOut === true }))
  if (
    sizes.length > LIMITS.sizes ||
    sizes.some((s) => !s.name || s.name.length > sizeField.max) ||
    new Set(sizes.map((s) => s.name)).size < sizes.length
  ) {
    return { error: `Confira os tamanhos de “${name}”.` }
  }

  const { images } = raw
  if (!Array.isArray(images) || !images.every(isImage)) return { error: `Escolha de novo as fotos de “${name}”.` }
  if (images.length > LIMITS.photos) return { error: `“${name}” pode ter no máximo ${LIMITS.photos} fotos.` }

  return {
    product: {
      id, name, category, price, description,
      sizes: sortSizes(sizes),
      images: [...new Set(images)],
      hidden: raw.hidden === true,
      featured: raw.featured === true,
    },
  }
}
