import { useState } from 'react'
import { inOffer, OFFER_LIMITS, offerTitle } from '../../shared/offers.js'

const [MIN, MAX] = OFFER_LIMITS.min
const QUANTITIES = Array.from({ length: MAX - MIN + 1 }, (_, i) => MIN + i)

export default function OfferForm({ offer, site, edit, onHero, onBack, onDelete }) {
  const { min, percent, each, active } = offer
  const onPhoto = site.hero.offer === offer.id

  function remove() {
    if (window.confirm(`Apagar a oferta “${offerTitle(offer)}”?`)) onDelete()
  }

  return (
    <section>
      <button className="adm-back" onClick={onBack}>
        Voltar para as ofertas
      </button>
      <h1>{offerTitle(offer)}</h1>

      <div className="adm-filters">
        <label>
          Quantas peças
          <select value={min} onChange={(e) => edit({ min: Number(e.target.value) })}>
            {QUANTITIES.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          Desconto em %
          <input
            inputMode="numeric"
            value={percent || ''}
            onChange={(e) => edit({ percent: Number(e.target.value.replace(/\D/g, '').slice(0, 2)) })}
          />
        </label>
      </div>

      <fieldset>
        <legend>E se a cliente levar {min + 1}?</legend>
        <label className="adm-check">
          <input type="radio" name="each" checked={each} onChange={() => edit({ each: true })} />
          Só {min} ganham desconto, as mais caras. A próxima conta para outro grupo de {min}.
        </label>
        <label className="adm-check">
          <input type="radio" name="each" checked={!each} onChange={() => edit({ each: false })} />
          Todas as {min + 1} ganham desconto.
        </label>
      </fieldset>

      <h2>Peças da oferta</h2>
      <p>Marque a aba inteira ou escolha peça por peça.</p>
      <ul className="adm-picks">
        {site.categories.map((c) => (
          <CategoryPick
            key={c.id}
            category={c}
            products={site.products.filter((p) => p.category === c.id)}
            offer={offer}
            edit={edit}
          />
        ))}
      </ul>

      <h2>Onde aparece</h2>
      <label className="adm-check">
        <input type="checkbox" checked={active} onChange={(e) => edit({ active: e.target.checked })} />
        Oferta valendo
      </label>
      <label className="adm-check">
        <input type="checkbox" checked={onPhoto} onChange={(e) => onHero(e.target.checked ? offer.id : null)} />
        Mostrar na foto principal
      </label>
      {onPhoto && !active && <p className="adm-hint">Enquanto a oferta está pausada, a foto principal mostra o seu texto.</p>}

      <button className="adm-btn adm-delete" onClick={remove}>
        Apagar oferta
      </button>
    </section>
  )
}

function CategoryPick({ category, products, offer, edit }) {
  const [open, setOpen] = useState(false)
  const whole = offer.categories.includes(category.id)
  const picked = products.filter((p) => inOffer(offer, p))
  const ids = products.map((p) => p.id)
  const otherProducts = offer.products.filter((id) => !ids.includes(id))
  const otherCategories = offer.categories.filter((id) => id !== category.id)

  function toggleCategory() {
    edit({ categories: whole ? otherCategories : [...otherCategories, category.id], products: otherProducts })
  }

  // Desmarcar uma peça de uma aba inteira deixa as outras escolhidas uma a uma.
  function toggleProduct(id) {
    const now = picked.map((p) => p.id)
    const next = now.includes(id) ? now.filter((i) => i !== id) : [...now, id]
    edit({ categories: otherCategories, products: [...otherProducts, ...next] })
  }

  return (
    <li>
      <label className="adm-check">
        <input
          type="checkbox"
          checked={whole}
          ref={(el) => {
            if (el) el.indeterminate = !whole && picked.length > 0
          }}
          onChange={toggleCategory}
        />
        {category.name}
      </label>
      <div className="adm-row">
        <small>{whole ? 'Todas, e as que você cadastrar depois' : `${picked.length} de ${products.length} na oferta`}</small>
        {products.length > 0 && (
          <button className="adm-link" aria-expanded={open} onClick={() => setOpen((v) => !v)} aria-label={`Escolher peças de ${category.name}`}>
            {open ? 'Fechar' : 'Escolher peças'}
          </button>
        )}
      </div>
      {open && (
        <div className="adm-picks-products" role="group" aria-label={`Peças de ${category.name}`}>
          {products.map((p) => (
            <label key={p.id} className="adm-check">
              <input type="checkbox" checked={picked.includes(p)} onChange={() => toggleProduct(p.id)} />
              {p.name || 'Peça sem nome'}
            </label>
          ))}
        </div>
      )}
    </li>
  )
}
