import { Link } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import CartLine from './CartLine'
import CartTotals from './CartTotals'
import CloseIcon from './CloseIcon'
import Drawer from './Drawer'

export default function CartDrawer() {
  const { items, count, isOpen, setIsOpen } = useCart()
  const close = () => setIsOpen(false)

  return (
    <Drawer open={isOpen} onClose={close} label="Sacola">
      <div className="drawer-head">
        <h2>Sacola [{count}]</h2>
        <button className="icon-btn" onClick={close} aria-label="Fechar sacola">
          <CloseIcon />
        </button>
      </div>

      {items.length === 0 ? (
        <div className="drawer-empty">
          <p>Sua sacola está vazia.</p>
          <Link to="/catalogo/todos" onClick={close} className="btn">
            Ver coleção
          </Link>
        </div>
      ) : (
        <>
          <ul className="lines">
            {items.map((item) => (
              <CartLine key={`${item.product.id}-${item.size}`} item={item} onNavigate={close} />
            ))}
          </ul>
          <div className="drawer-foot">
            <CartTotals onNavigate={close} />
            <Link to="/carrinho" onClick={close} className="btn btn-solid">
              Ver sacola
            </Link>
          </div>
        </>
      )}
    </Drawer>
  )
}
