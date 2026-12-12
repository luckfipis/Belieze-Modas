import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { visibleCatalog } from '../../shared/catalog.js'
import { visibleOffers } from '../../shared/offers.js'
import { DEFAULT_SITE } from '../../shared/site.js'

const SiteContext = createContext(null)

// O painel abre a loja dentro de um quadro com ?previa para mostrar a edição ao vivo.
const isPreview = new URLSearchParams(window.location.search).has('previa') && window.parent !== window

export function SiteProvider({ children }) {
  // Em produção o conteúdo já vem dentro da página (window.__SITE__).
  const [site, setSite] = useState(isPreview ? null : window.__SITE__ ?? null)

  useEffect(() => {
    if (isPreview) return listenToPanel(setSite)
    if (window.__SITE__) return

    fetch('/api/site')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then(setSite)
      .catch((err) => {
        console.error('Servidor fora do ar, mostrando o conteúdo padrão.', err)
        setSite(DEFAULT_SITE)
      })
  }, [])

  // Daqui para a frente a loja só enxerga o que não está escondido.
  const shown = useMemo(() => {
    if (!site) return null
    const catalog = visibleCatalog(site)
    return { ...site, ...catalog, offers: visibleOffers(site.offers, catalog.products) }
  }, [site])

  if (!shown) return null
  return <SiteContext.Provider value={shown}>{children}</SiteContext.Provider>
}

// Abre no quadro a página que está sendo editada e rola até a parte certa.
function show({ path, section }) {
  // replace: a navegação do quadro não pode entrar no botão "voltar" do painel.
  if (window.location.hash !== `#${path}`) window.location.replace(`#${path}`)
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const target = section && document.getElementById(section)
      if (target) target.scrollIntoView({ block: 'center' })
      else window.scrollTo(0, 0)
    })
  )
}

function listenToPanel(setSite) {
  function onMessage(event) {
    if (event.origin !== window.location.origin || event.source !== window.parent) return
    if (event.data?.type === 'belieze:rascunho') setSite(event.data.site)
    if (event.data?.type === 'belieze:mostrar') show(event.data)
  }
  window.addEventListener('message', onMessage)
  window.parent.postMessage({ type: 'belieze:pronto' }, window.location.origin)
  return () => window.removeEventListener('message', onMessage)
}

export const useSite = () => useContext(SiteContext)

export const categoryPath = (id) => `/catalogo/${id}`

export const offerPath = (id) => `/oferta/${id}`
