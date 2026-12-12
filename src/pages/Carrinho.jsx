import { Link } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { useTitle } from '../lib/useTitle'
import CartLine from '../components/CartLine'
import CartTotals from '../components/CartTotals'

export default function Carrinho() {
  const { items, count } = useCart()
  useTitle('Sacola')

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
        {/*
          Pagamento: integração com Mercado Pago entra aqui assim que a conta
          estiver criada. Por enquanto o botão só sinaliza o próximo passo.
          O valor cobrado tem que ser recalculado no servidor, com priceCart (shared/offers.js).
        */}
        <button className="btn btn-solid" disabled>
          Pagamento em breve
        </button>
        <p>O pagamento com PIX e cartão ainda não está disponível.</p>
      </aside>
    </div>
  )
}
