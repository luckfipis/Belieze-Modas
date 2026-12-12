import { visibleCatalog } from '../../shared/catalog.js'
import { OFFER_LIMITS, offerScope, offerTitle, visibleOffers } from '../../shared/offers.js'

export default function OfferList({ site, onOpen, onCreate }) {
  const { offers } = site
  const shop = visibleCatalog(site)

  function state(offer) {
    if (!offer.active) return 'Pausada'
    if (!visibleOffers([offer], shop.products).length) return 'Nenhuma peça desta oferta está no site'
    return offerScope(offer, shop)
  }

  return (
    <section>
      <h1>Ofertas</h1>
      <p>O desconto entra sozinho na sacola quando a cliente leva a quantidade certa.</p>
      {offers.length < OFFER_LIMITS.offers && (
        <button className="adm-btn adm-btn-main adm-new" onClick={onCreate}>
          Nova oferta
        </button>
      )}

      {offers.length === 0 && <p className="adm-none">Nenhuma oferta ainda.</p>}
      <ul className="adm-products">
        {offers.map((o) => (
          <li key={o.id}>
            <button onClick={() => onOpen(o.id)}>
              <span>
                <strong>{offerTitle(o)}</strong>
                <small>{state(o)}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {offers.length > 1 && (
        <p className="adm-hint">Os descontos não somam. Se uma peça está em duas ofertas, vale o maior desconto que a cliente alcançar.</p>
      )}
    </section>
  )
}
