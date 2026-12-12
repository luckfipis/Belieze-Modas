import { Link } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { formatPrice } from '../lib/format'
import ProductImage from './ProductImage'

export default function CartLine({ item, onNavigate }) {
  const { updateQty, removeItem } = useCart()
  const { product, size, qty, available } = item

  return (
    <li className={available ? 'line' : 'line is-sold-out'}>
      <Link to={`/produto/${product.id}`} onClick={onNavigate} aria-label={product.name}>
        <ProductImage product={product} />
      </Link>
      <div className="line-info">
        <Link to={`/produto/${product.id}`} onClick={onNavigate}>
          {product.name}
        </Link>
        <span>{available ? formatPrice(product.price * qty) : 'Esgotado'}</span>
        <span>Tamanho {size}</span>
        {available && (
          <div className="qty">
            <button onClick={() => updateQty(product.id, size, qty - 1)} aria-label={`Diminuir ${product.name}`}>
              −
            </button>
            <span>{qty}</span>
            <button onClick={() => updateQty(product.id, size, qty + 1)} aria-label={`Aumentar ${product.name}`}>
              +
            </button>
          </div>
        )}
        <button className="line-remove" onClick={() => removeItem(product.id, size)}>
          Remover
        </button>
      </div>
    </li>
  )
}
