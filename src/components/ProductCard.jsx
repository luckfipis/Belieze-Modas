import { useState } from 'react'
import { Link } from 'react-router-dom'
import { isSoldOut } from '../../shared/catalog.js'
import { useCart } from '../context/CartContext'
import { formatPrice } from '../lib/format'
import ProductImage from './ProductImage'
import SizePicker from './SizePicker'

export default function ProductCard({ product }) {
  const { addItem } = useCart()
  const [choosing, setChoosing] = useState(false)
  const soldOut = isSoldOut(product)

  function add(size) {
    addItem(product, size)
    setChoosing(false)
  }

  return (
    <article className="card">
      <div className="card-media">
        <Link to={`/produto/${product.id}`} aria-label={product.name}>
          <ProductImage product={product} />
        </Link>
        {choosing && !soldOut && (
          <div className="card-sizes">
            <SizePicker product={product} onSelect={add} />
          </div>
        )}
        {!soldOut && (
          <button
            className={choosing ? 'card-add is-open' : 'card-add'}
            onClick={() => setChoosing((v) => !v)}
            aria-expanded={choosing}
            aria-label={choosing ? 'Fechar tamanhos' : `Escolher tamanho de ${product.name}`}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 4v16M4 12h16" />
            </svg>
          </button>
        )}
      </div>
      <div className="card-info">
        <Link to={`/produto/${product.id}`}>{product.name}</Link>
        <span>{soldOut ? 'Esgotado' : formatPrice(product.price)}</span>
      </div>
    </article>
  )
}
