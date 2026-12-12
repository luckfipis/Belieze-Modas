import { Link } from 'react-router-dom'
import { offerTitle } from '../../shared/offers.js'
import { useCart } from '../context/CartContext'
import { formatPrice } from '../lib/format'
import { offerPath } from '../lib/site'

export default function CartTotals({ onNavigate }) {
  const { subtotal, discounts, next, total } = useCart()

  return (
    <div className="totals">
      {next && (
        <p>
          Leve mais {next.missing === 1 ? '1 peça' : `${next.missing} peças`} da oferta {offerTitle(next.offer)}.{' '}
          <Link to={offerPath(next.offer.id)} onClick={onNavigate} className="link-underline">
            Ver peças
          </Link>
        </p>
      )}
      {discounts.length > 0 && (
        <div>
          <span>Subtotal</span>
          <span>{formatPrice(subtotal)}</span>
        </div>
      )}
      {discounts.map(({ offer, amount }) => (
        <div key={offer.id}>
          <span>{offerTitle(offer)}</span>
          <span>{formatPrice(-amount)}</span>
        </div>
      ))}
      <div className="total">
        <span>Total</span>
        <span>{formatPrice(total)}</span>
      </div>
    </div>
  )
}
