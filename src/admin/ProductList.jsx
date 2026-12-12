import { useState } from 'react'
import { isSoldOut, normalize } from '../../shared/catalog.js'
import ProductImage from '../components/ProductImage'
import { formatPrice } from '../lib/format'

export default function ProductList({ products, categories, onOpen, onCreate }) {
  const [category, setCategory] = useState('')
  const [text, setText] = useState('')
  const shown = products.filter(
    (p) => (!category || p.category === category) && normalize(p.name).includes(normalize(text))
  )

  return (
    <section>
      <h1>Peças</h1>
      <p>Toque em uma peça para mudar a foto, o preço ou os tamanhos.</p>
      <button className="adm-btn adm-btn-main adm-new" onClick={() => onCreate(category || categories[0].id)}>
        Nova peça
      </button>

      <div className="adm-filters">
        <label>
          Procurar
          <input type="search" value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <label>
          Aba
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">Todas</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {shown.length === 0 && <p className="adm-none">Nenhuma peça aqui.</p>}
      <ul className="adm-products">
        {shown.map((p) => (
          <li key={p.id}>
            <button onClick={() => onOpen(p.id)}>
              <ProductImage product={p} />
              <span>
                <strong>{p.name || 'Peça sem nome'}</strong>
                <span>{p.price ? formatPrice(p.price) : 'Sem preço'}</span>
                <small>{notes(p, categories)}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

function notes(product, categories) {
  const category = categories.find((c) => c.id === product.category)
  return [
    category?.name,
    !product.images.length && 'sem foto',
    isSoldOut(product) && 'esgotada',
    (product.hidden || category?.hidden) && 'escondida',
  ]
    .filter(Boolean)
    .join(', ')
}
