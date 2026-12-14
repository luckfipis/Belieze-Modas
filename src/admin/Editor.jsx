import { useEffect, useState } from 'react'
import { newProduct, visibleCatalog } from '../../shared/catalog.js'
import { newOffer, visibleOffers } from '../../shared/offers.js'
import { DEFAULT_SITE, parseSite, repairLink } from '../../shared/site.js'
import { api } from './api'
import CategoryForm from './CategoryForm'
import DeliveryForm from './DeliveryForm'
import HeroForm from './HeroForm'
import History from './History'
import OfferForm from './OfferForm'
import OfferList from './OfferList'
import Orders from './Orders'
import PasswordForm from './PasswordForm'
import Preview from './Preview'
import ProductForm from './ProductForm'
import ProductList from './ProductList'
import { same } from './same'
import TextForm from './TextForm'

const TABS = [
  { id: 'orders', label: 'Pedidos' },
  { id: 'hero', label: 'Foto' },
  { id: 'products', label: 'Peças' },
  { id: 'categories', label: 'Abas' },
  { id: 'offers', label: 'Ofertas' },
  { id: 'delivery', label: 'Entrega' },
  { id: 'texts', label: 'Textos' },
  { id: 'history', label: 'Histórico' },
]

const NO_PREVIEW = ['orders', 'password']

// Telas com uma lista onde se abre um item. O id da tela é o nome da lista no site.
const IS_BLANK = {
  products: (p) => !p.name && !p.price && !p.description && !p.images.length,
  offers: (o) => !o.categories.length && !o.products.length,
}

export default function Editor({ draft, setDraft, published, onPublished, onSignedOut }) {
  const [tab, setTab] = useState('hero')
  const [itemId, setItemId] = useState(null) // peça ou oferta aberta
  const [textSection, setTextSection] = useState('home')
  const [previewOpen, setPreviewOpen] = useState(false) // só no celular
  const [status, setStatus] = useState(null) // { error } ou { ok }
  const [publishing, setPublishing] = useState(false)
  const changed = !same(draft, published)
  const item = IS_BLANK[tab] && draft[tab].find((i) => i.id === itemId)

  // Avisa antes de fechar a página com mudanças que ainda não foram ao ar.
  useEffect(() => {
    if (!changed) return
    const warn = (event) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [changed])

  // `change` recebe o site atual e devolve só as partes que mudam.
  function edit(change) {
    setStatus(null)
    setDraft((site) => repairLink({ ...site, ...change(site) }))
  }

  const editPart = (part, change) => edit((site) => ({ [part]: { ...site[part], ...change } }))
  // O texto próprio fica guardado para quando a oferta acabar, então não pode ficar vazio escondido.
  const showOffer = (offer) =>
    editPart('hero', { offer, title: draft.hero.title.trim() ? draft.hero.title : DEFAULT_SITE.hero.title })
  const editList = (list, change) => edit((site) => ({ [list]: change(site[list]) }))
  const editItem = (change) =>
    editList(tab, (list) => list.map((i) => (i.id === item.id ? { ...i, ...change(i) } : i)))

  function go(nextTab, nextItem = null) {
    // Item novo aberto e abandonado em branco não pode atrapalhar a publicação.
    const isNew = item && !published[tab].some((i) => i.id === item.id)
    if (isNew && item.id !== nextItem && IS_BLANK[tab](item)) removeItem()
    setTab(nextTab)
    if (NO_PREVIEW.includes(nextTab)) setPreviewOpen(false)
    setItemId(nextItem)
  }

  function create(list, created) {
    editList(list, (items) => [created, ...items])
    go(list, created.id)
  }

  function removeItem() {
    editList(tab, (list) => list.filter((i) => i.id !== item.id))
    setItemId(null)
  }

  function fail(err) {
    if (err.status === 401) onSignedOut()
    else setStatus({ error: err.message })
  }

  async function publish() {
    const { error, where } = parseSite(draft)
    if (error) {
      // Abre a tela onde está o problema.
      if (where) go(where.tab, where.item)
      setPreviewOpen(false)
      return setStatus({ error })
    }
    setPublishing(true)
    setStatus(null)
    try {
      onPublished(await api('PUT', '/site', draft))
      setStatus({ ok: 'Publicado. O site já está com as mudanças.' })
    } catch (err) {
      fail(err)
    }
    setPublishing(false)
  }

  function undo() {
    setDraft(published)
    setStatus(null)
  }

  async function signOut() {
    if (changed && !window.confirm('Você tem mudanças que não foram publicadas. Sair mesmo assim?')) return
    try {
      await api('POST', '/logout')
      undo()
      onSignedOut()
    } catch (err) {
      fail(err)
    }
  }

  const look = previewOpen ? ' is-preview' : NO_PREVIEW.includes(tab) ? ' is-wide' : ''

  return (
    <div className={`adm adm-editor${look}`}>
      <header className="adm-top">
        <span className="adm-logo">BELIEZE</span>
        <a href="/" target="_blank" rel="noreferrer">
          Abrir o site
        </a>
        <button onClick={() => go('password')}>Senha</button>
        <button onClick={signOut}>Sair</button>
      </header>

      {/* A key faz cada tela abrir no topo. */}
      <div className="adm-form" key={`${tab}-${item?.id}`}>
        <nav className="adm-tabs" aria-label="O que você quer mudar?">
          {TABS.map((t) => (
            <button key={t.id} aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
              {t.label}
            </button>
          ))}
        </nav>
        {tab === 'hero' && (
          <HeroForm
            hero={draft.hero}
            categories={draft.categories.filter((c) => !c.hidden)}
            offers={visibleOffers(draft.offers, visibleCatalog(draft).products)}
            edit={(change) => editPart('hero', change)}
            onOffer={showOffer}
            onFail={fail}
          />
        )}
        {tab === 'products' && !item && (
          <ProductList
            products={draft.products}
            categories={draft.categories}
            onOpen={(id) => go('products', id)}
            onCreate={(category) => create('products', newProduct(category))}
          />
        )}
        {tab === 'products' && item && (
          <ProductForm
            product={item}
            categories={draft.categories}
            edit={editItem}
            onBack={() => go('products')}
            onDelete={removeItem}
            onFail={fail}
          />
        )}
        {tab === 'offers' && !item && (
          <OfferList site={draft} onOpen={(id) => go('offers', id)} onCreate={() => create('offers', newOffer())} />
        )}
        {tab === 'offers' && item && (
          <OfferForm
            offer={item}
            site={draft}
            edit={(change) => editItem(() => change)}
            onHero={showOffer}
            onBack={() => go('offers')}
            onDelete={removeItem}
          />
        )}
        {tab === 'categories' && (
          <CategoryForm
            site={draft}
            edit={(change) => editList('categories', change)}
            onMessage={setStatus}
          />
        )}
        {tab === 'orders' && <Orders onFail={fail} />}
        {tab === 'password' && <PasswordForm onSignedOut={onSignedOut} />}
        {tab === 'delivery' && (
          <DeliveryForm delivery={draft.delivery} edit={(change) => editPart('delivery', change)} />
        )}
        {tab === 'texts' && <TextForm site={draft} edit={editPart} onFocusSection={setTextSection} />}
        {tab === 'history' && (
          <History
            draft={draft}
            published={published}
            onFail={fail}
            onRestore={(parts, label) => {
              edit(() => parts)
              setStatus({ ok: `${label}: voltou como era. Publique para colocar no site.` })
            }}
          />
        )}
      </div>

      <Preview site={draft} {...viewFor(tab, item, textSection, draft)} />

      <footer className="adm-bar">
        <p role="status" className={status?.error ? 'adm-error' : undefined}>
          {status?.error ?? status?.ok ?? (changed ? 'Você tem mudanças que ainda não estão no site.' : 'Tudo publicado.')}
        </p>
        <button className="adm-btn adm-preview-toggle" onClick={() => setPreviewOpen((v) => !v)}>
          {previewOpen ? 'Voltar a editar' : 'Ver como fica'}
        </button>
        {changed && (
          <button className="adm-btn" onClick={undo} disabled={publishing}>
            Desfazer
          </button>
        )}
        <button className="adm-btn adm-btn-main" onClick={publish} disabled={!changed || publishing}>
          {publishing ? 'Publicando…' : 'Publicar'}
        </button>
      </footer>
    </div>
  )
}

// Que página da loja a prévia mostra, e em que parte dela.
function viewFor(tab, item, textSection, site) {
  const { products } = visibleCatalog(site)
  if (tab === 'products') {
    const onSite = item && products.some((p) => p.id === item.id)
    return { path: onSite ? `/produto/${item.id}` : '/catalogo/todos' }
  }
  if (tab === 'offers' && item && visibleOffers([item], products).length) return { path: `/oferta/${item.id}` }
  if (tab === 'categories') return { path: '/', section: 'site-categories' }
  if (tab === 'delivery') return { path: '/', section: 'site-info' }
  return { path: '/', section: tab === 'texts' ? `site-${textSection}` : 'site-hero' }
}
