import { useCallback, useEffect, useState } from 'react'
import { PAYMENT_METHOD, PAYMENT_STATUS } from '../../shared/checkout.js'
import Totals from '../components/Totals'
import { formatPrice } from '../lib/format'
import { api } from './api'

const date = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
const when = (value) => date.format(new Date(value))
const CHECK_EVERY = 60_000

const isPaid = (o) => o.status === 'approved'
const GROUPS = [
  { id: 'todo', label: 'Para enviar', has: (o) => isPaid(o) && !o.doneAt, none: 'Nenhum pedido esperando envio.' },
  { id: 'done', label: 'Enviados', has: (o) => isPaid(o) && o.doneAt, none: 'Nenhum pedido enviado ainda.' },
  { id: 'other', label: 'Não pagos', has: (o) => !isPaid(o), none: 'Nenhum pedido parado.' },
]

export default function Orders({ onFail }) {
  const [data, setData] = useState(null) // { ready, orders }
  const [group, setGroup] = useState(GROUPS[0])
  const [openId, setOpenId] = useState(null)

  const load = useCallback(() => api('GET', '/orders').then(setData, onFail), [])

  useEffect(() => {
    load()
    const timer = setInterval(load, CHECK_EVERY)
    return () => clearInterval(timer)
  }, [load])

  if (!data) return <p>Abrindo os pedidos…</p>

  const { ready, orders } = data
  const order = orders.find((o) => o.id === openId)
  if (order) {
    return (
      <Order
        key={order.id}
        order={order}
        onBack={() => setOpenId(null)}
        onFail={onFail}
        onSaved={(saved) => setData((d) => ({ ...d, orders: d.orders.map((o) => (o.id === saved.id ? saved : o)) }))}
      />
    )
  }

  const shown = orders.filter(group.has)
  return (
    <section>
      <h1>Pedidos</h1>
      {!ready && <p className="adm-notice">O pagamento ainda não foi ligado, então ninguém consegue comprar no site.</p>}
      <div className="adm-chips" role="group" aria-label="Quais pedidos mostrar">
        {GROUPS.map((g) => (
          <button key={g.id} aria-pressed={g === group} onClick={() => setGroup(g)}>
            {g.label} ({orders.filter(g.has).length})
          </button>
        ))}
      </div>
      {shown.length === 0 && <p className="adm-none">{group.none}</p>}
      <ul className="adm-products">
        {shown.map((o) => (
          <li key={o.id}>
            <button onClick={() => setOpenId(o.id)}>
              <span>
                <strong>
                  Pedido {o.id}, {o.customer.name}
                </strong>
                <small>
                  {formatPrice(o.total)}, {o.kind === 'retirada' ? 'retirada' : 'entrega'}. {when(o.paidAt ?? o.createdAt)}
                </small>
                {!isPaid(o) && <small>{PAYMENT_STATUS[o.status]}</small>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {group.id === 'other' && shown.length > 0 && (
        <p className="adm-hint">Não envie estes. Se a cliente pagar, o pedido passa sozinho para “Para enviar”.</p>
      )}
    </section>
  )
}

function Order({ order, onBack, onFail, onSaved }) {
  const [tracking, setTracking] = useState(order.tracking)
  const [saving, setSaving] = useState(false)
  const { customer, address, status } = order
  const pickup = order.kind === 'retirada'
  const paid = isPaid(order)

  async function save(done) {
    setSaving(true)
    try {
      onSaved(await api('PUT', `/orders/${order.id}`, { done, tracking }))
    } catch (err) {
      onFail(err)
    }
    setSaving(false)
  }

  return (
    <section>
      <button className="adm-back" onClick={onBack}>
        Voltar para os pedidos
      </button>
      <h1>Pedido {order.id}</h1>
      <p>
        <strong>{PAYMENT_STATUS[status]}</strong>
        {paid && ` com ${PAYMENT_METHOD[order.method] ?? 'Mercado Pago'}, ${when(order.paidAt)}`}
      </p>
      {!paid && status !== 'refunded' && <p className="adm-notice">Não envie: este pedido ainda não foi pago.</p>}
      {status === 'refunded' && <p className="adm-notice">Não envie: o dinheiro voltou para a cliente.</p>}
      {order.extraPaymentId && (
        <p className="adm-notice">
          A cliente pagou duas vezes. Devolva o pagamento {order.extraPaymentId} no aplicativo do Mercado Pago.
        </p>
      )}

      <h2>Peças para separar</h2>
      <ul className="adm-order-items">
        {order.items.map((i) => (
          <li key={`${i.id}-${i.size}`}>
            {i.image && <img src={`${i.image}/pequena`} alt="" />}
            <span>
              <strong>
                {i.qty}x {i.name}
              </strong>
              Tamanho {i.size}, {formatPrice(i.price)} cada
            </span>
          </li>
        ))}
      </ul>
      <div className="totals">
        <Totals {...order} />
      </div>

      <h2>{pickup ? 'Quem vai retirar' : 'Enviar para'}</h2>
      <address className="adm-address">
        {customer.name}
        {address && (
          <>
            <br />
            {address.street}, {address.number}
            {address.complement && `, ${address.complement}`}
            <br />
            {address.district}, {address.city} - {address.state}
            <br />
            CEP {address.cep.replace(/(\d{5})(\d{3})/, '$1-$2')}
          </>
        )}
        <br />
        CPF {customer.cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')}
      </address>

      <h2>Falar com a cliente</h2>
      <p className="adm-row">
        <a className="adm-link adm-contact" href={`https://wa.me/55${customer.phone}`} target="_blank" rel="noreferrer">
          WhatsApp {customer.phone.replace(/(\d{2})(\d{4,5})(\d{4})/, '($1) $2-$3')}
        </a>
        <a className="adm-link adm-contact" href={`mailto:${customer.email}`}>
          {customer.email}
        </a>
      </p>

      {paid && (
        <>
          <h2>{pickup ? 'Retirada' : 'Envio'}</h2>
          {order.doneAt && (
            <p>
              {pickup ? 'Entregue' : 'Enviado'} em {when(order.doneAt)}.
            </p>
          )}
          {!pickup && (
            <label>
              Código de rastreio
              <input value={tracking} maxLength={60} onChange={(e) => setTracking(e.target.value)} />
              <small>Aparece para a cliente na página do pedido. Pode deixar vazio.</small>
            </label>
          )}
          {order.doneAt ? (
            <div className="adm-row adm-order-actions">
              {!pickup && (
                <button className="adm-btn adm-btn-main" disabled={saving || tracking.trim() === order.tracking} onClick={() => save(true)}>
                  Salvar código
                </button>
              )}
              <button className="adm-btn" disabled={saving} onClick={() => save(false)}>
                {pickup ? 'Ainda não retirou' : 'Ainda não enviei'}
              </button>
            </div>
          ) : (
            <button className="adm-btn adm-btn-main adm-new" disabled={saving} onClick={() => save(true)}>
              {pickup ? 'Marcar como entregue' : 'Marcar como enviado'}
            </button>
          )}
          <p className="adm-hint adm-none">Para devolver o dinheiro, use o aplicativo do Mercado Pago. O pedido muda aqui sozinho.</p>
        </>
      )}
    </section>
  )
}
