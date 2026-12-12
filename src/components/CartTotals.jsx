import { Link } from 'react-router-dom'
import { offerTitle } from '../../shared/offers.js'
import { useCart } from '../context/CartContext'
import { offerPath } from '../lib/site'
import Totals from './Totals'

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
      <Totals
        subtotal={subtotal}
        discounts={discounts.map(({ offer, amount }) => ({ title: offerTitle(offer), amount }))}
        total={total}
      />
    </div>
  )
}
