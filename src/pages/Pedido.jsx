import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Totals from '../components/Totals'
import { useCart } from '../context/CartContext'
import { shopApi } from '../lib/shop'
import { useSite } from '../lib/site'
import { useTitle } from '../lib/useTitle'

const WAITING = ['new', 'pending']
const CHECK_EVERY = 5000
const MAX_CHECKS = 120 // dez minutos

export default function Pedido() {
  const { token } = useParams()
  const { delivery } = useSite()
  const { finishOrder } = useCart()
  const [order, setOrder] = useState(null)
  const [error, setError] = useState('')
  useTitle('Seu pedido')

  // O PIX leva alguns segundos para cair, então a página pergunta de novo sozinha.
  useEffect(() => {
    let timer
    let stopped = false
    let checks = 0
    async function check() {
      let wait = true
      try {
        const found = await shopApi('GET', `/pedidos/${token}`)
        if (stopped) return
        setOrder(found)
        setError('')
        wait = WAITING.includes(found.status)
        if (found.status === 'approved' || found.status === 'pending') finishOrder(token)
      } catch (err) {
        if (stopped) return
        setError(err.message)
        wait = err.status !== 404
      }
      if (wait && ++checks < MAX_CHECKS) timer = setTimeout(check, CHECK_EVERY)
    }
    check()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [token])

  if (!order) {
    return (
      <div className="page-top empty">
        <h1 role="status">{error || 'Abrindo seu pedido…'}</h1>
      </div>
    )
  }

  const { title, text } = message(order, delivery)

  return (
    <div className="page-top cart">
      <div className="order-status">
        <h1>Pedido {order.id}</h1>
        <div role="status">
          <p className="order-title">{title}</p>
          <p>{text}</p>
        </div>
        {order.tracking && <p>Código de rastreio: {order.tracking}</p>}
        {order.payUrl && (
          <a className="btn btn-solid" href={order.payUrl}>
            {order.status === 'rejected' ? 'Tentar de novo' : 'Pagar agora'}
          </a>
        )}
        <p>Guarde o endereço desta página para acompanhar o pedido.</p>
      </div>
      <aside className="cart-summary">
        <ul className="order-lines">
          {order.items.map((i) => (
            <li key={`${i.id}-${i.size}`}>
              {i.qty}x {i.name}, {i.size}
            </li>
          ))}
        </ul>
        <div className="totals">
          <Totals {...order} />
        </div>
        <Link to="/catalogo/todos" className="btn">
          Ver coleção
        </Link>
      </aside>
    </div>
  )
}

function message({ status, done, kind, payUrl, pickupInfo }, delivery) {
  const pickup = kind === 'retirada'
  if (status === 'approved' && done) {
    return pickup
      ? { title: 'Pedido entregue', text: 'Obrigada pela compra.' }
      : { title: 'Pedido a caminho', text: 'Já enviamos suas peças.' }
  }
  if (status === 'approved') {
    return { title: 'Pagamento confirmado', text: pickup ? `Retire em: ${pickupInfo}` : `Agora vamos preparar o envio. ${delivery.days}` }
  }
  if (status === 'pending') {
    return { title: 'Aguardando o pagamento', text: 'Assim que o Mercado Pago confirmar, esta página muda sozinha.' }
  }
  if (status === 'refunded') return { title: 'Dinheiro devolvido', text: 'O Mercado Pago devolveu o valor deste pedido.' }
  if (!payUrl) return { title: 'Este pedido venceu', text: 'Nada foi cobrado. Se ainda quiser as peças, faça um pedido novo.' }
  if (status === 'rejected') return { title: 'O pagamento não foi aprovado', text: 'Você pode tentar com outro cartão ou com PIX.' }
  return { title: 'Falta pagar', text: 'Se você acabou de pagar, espere um instante. Esta página muda sozinha.' }
}
