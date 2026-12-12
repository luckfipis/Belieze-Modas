import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { canDeliver } from '../../shared/checkout.js'
import { useCart } from '../context/CartContext'
import { shippingText } from '../lib/format'
import { shopApi } from '../lib/shop'
import { useSite } from '../lib/site'
import { useTitle } from '../lib/useTitle'
import CartLine from '../components/CartLine'
import CartTotals from '../components/CartTotals'

export default function Carrinho() {
  const { items, count } = useCart()
  const { delivery } = useSite()
  const [ready, setReady] = useState(null) // null = ainda perguntando ao servidor
  useTitle('Sacola')

  useEffect(() => {
    shopApi('GET', '/pagamentos').then((res) => setReady(res.ready), () => setReady(false))
  }, [])

  if (items.length === 0) {
    return (
      <div className="page-top empty">
        <h1>Sua sacola está vazia</h1>
        <Link to="/catalogo/todos" className="btn">
          Ver coleção
        </Link>
      </div>
    )
  }

  const open = ready && canDeliver(delivery)

  return (
    <div className="page-top cart">
      <div>
        <h1>Sacola [{count}]</h1>
        <ul className="lines">
          {items.map((item) => (
            <CartLine key={`${item.product.id}-${item.size}`} item={item} />
          ))}
        </ul>
      </div>

      <aside className="cart-summary">
        <CartTotals />
        {open && count > 0 ? (
          <Link to="/finalizar" className="btn btn-solid">
            Finalizar compra
          </Link>
        ) : (
          <button className="btn btn-solid" disabled>
            Finalizar compra
          </button>
        )}
        {ready !== null && !open && <p>A loja ainda não está recebendo pedidos.</p>}
        {open && delivery.ship && <p>Entrega: {shippingText(delivery)}.</p>}
        {open && delivery.pickup && <p>Retirada na loja: grátis.</p>}
      </aside>
    </div>
  )
}
