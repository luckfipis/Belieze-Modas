import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ADDRESS_FIELDS, canDeliver, CUSTOMER_FIELDS, parseBuyer, shippingFor, STATES } from '../../shared/checkout.js'
import { offerTitle } from '../../shared/offers.js'
import Totals from '../components/Totals'
import { LAST_ORDER_KEY, useCart } from '../context/CartContext'
import { shippingText } from '../lib/format'
import { shopApi } from '../lib/shop'
import { useSite } from '../lib/site'
import { useTitle } from '../lib/useTitle'

const FORM_KEY = 'belieze:compra'
const blank = (fields) => Object.fromEntries(Object.keys(fields).map((name) => [name, '']))

// O que foi digitado fica só nesta aba, para não se perder se a cliente voltar do pagamento.
function loadForm() {
  const empty = { customer: blank(CUSTOMER_FIELDS), address: blank(ADDRESS_FIELDS), kind: '' }
  try {
    const saved = JSON.parse(sessionStorage.getItem(FORM_KEY))
    return {
      customer: { ...empty.customer, ...saved?.customer },
      address: { ...empty.address, ...saved?.address },
      kind: saved?.kind ?? '',
    }
  } catch {
    return empty
  }
}

export default function Finalizar() {
  const { items, count, subtotal, discounts, total: goods } = useCart()
  const { delivery } = useSite()
  const [form, setForm] = useState(loadForm)
  const [problem, setProblem] = useState(null) // { message, field, reload }
  const [sending, setSending] = useState(false)
  const formRef = useRef(null)
  useTitle('Finalizar compra')

  const { customer, address } = form
  const kinds = [delivery.ship && 'entrega', delivery.pickup && 'retirada'].filter(Boolean)
  const kind = kinds.includes(form.kind) ? form.kind : kinds[0]
  const shipping = shippingFor(delivery, kind, goods)
  const total = goods + shipping

  useEffect(() => {
    try {
      sessionStorage.setItem(FORM_KEY, JSON.stringify(form))
    } catch {
      // Navegação privada: o formulário só não sobrevive a recarregar a página.
    }
  }, [form])

  // Ao voltar da página do Mercado Pago, o navegador pode mostrar esta tela como ela estava.
  useEffect(() => {
    const back = () => setSending(false)
    window.addEventListener('pageshow', back)
    return () => window.removeEventListener('pageshow', back)
  }, [])

  // Leva a cliente até o campo com problema.
  useEffect(() => {
    if (problem?.field) formRef.current.querySelector(`[name="${problem.field}"]`)?.focus()
  }, [problem])

  const set = (part, change) => setForm((f) => ({ ...f, [part]: { ...f[part], ...change } }))

  async function changeCep(cep) {
    set('address', { cep })
    const digits = cep.replace(/\D/g, '')
    if (digits.length !== 8) return
    try {
      const found = await (await fetch(`https://viacep.com.br/ws/${digits}/json/`)).json()
      if (found.erro) return
      setForm((f) => {
        if (f.address.cep.replace(/\D/g, '') !== digits) return f // já digitou outro
        return {
          ...f,
          address: {
            ...f.address,
            street: found.logradouro || f.address.street,
            district: found.bairro || f.address.district,
            city: found.localidade || f.address.city,
            state: found.uf || f.address.state,
          },
        }
      })
    } catch {
      // A busca é só uma ajuda: sem ela, a cliente digita o endereço.
    }
  }

  async function submit(event) {
    event.preventDefault()
    const { error, field } = parseBuyer({ customer, kind, address }, delivery)
    if (error) return setProblem({ message: error, field })
    setProblem(null)
    setSending(true)
    try {
      const lines = items.filter((i) => i.available).map((i) => ({ id: i.product.id, size: i.size, qty: i.qty }))
      const { token, payUrl } = await shopApi('POST', '/pedidos', { customer, kind, address, lines, total })
      try {
        localStorage.setItem(LAST_ORDER_KEY, token)
      } catch {
        // Sem armazenamento, a sacola só não se esvazia sozinha depois do pagamento.
      }
      window.location.assign(payUrl)
    } catch (err) {
      setProblem({ message: err.message, field: err.field, reload: err.reload })
      setSending(false)
    }
  }

  if (!count || !canDeliver(delivery)) {
    return (
      <div className="page-top empty">
        <h1>{count ? 'A loja ainda não está recebendo pedidos' : 'Sua sacola está vazia'}</h1>
        <Link to="/catalogo/todos" className="btn">
          Ver coleção
        </Link>
      </div>
    )
  }

  const field = (part, name, def, onChange) => (
    <TextField
      key={name}
      name={name}
      field={def}
      value={form[part][name]}
      invalid={problem?.field === name}
      onChange={onChange ?? ((value) => set(part, { [name]: value }))}
    />
  )

  return (
    <form className="page-top cart checkout" onSubmit={submit} noValidate ref={formRef}>
      <div>
        <h1>Finalizar compra</h1>

        <h2>Seus dados</h2>
        <div className="fields">
          {Object.entries(CUSTOMER_FIELDS).map(([name, def]) => field('customer', name, def))}
        </div>

        <h2>Como quer receber</h2>
        <div className="choices">
          {delivery.ship && (
            <Choice value="entrega" checked={kind === 'entrega'} onChange={() => setForm((f) => ({ ...f, kind: 'entrega' }))}>
              Entrega
              <small>
                {shippingText(delivery)}. {delivery.days}
              </small>
            </Choice>
          )}
          {delivery.pickup && (
            <Choice value="retirada" checked={kind === 'retirada'} onChange={() => setForm((f) => ({ ...f, kind: 'retirada' }))}>
              Retirar na loja
              <small>Grátis. {delivery.pickupInfo}</small>
            </Choice>
          )}
        </div>

        {kind === 'entrega' && (
          <>
            <h2>Endereço</h2>
            <div className="fields">
              {Object.entries(ADDRESS_FIELDS).map(([name, def]) => {
                if (name === 'cep') return field('address', name, def, changeCep)
                if (name !== 'state') return field('address', name, def)
                return (
                  <label key={name}>
                    {def.label}
                    <select
                      name={name}
                      value={address.state}
                      autoComplete={def.autoComplete}
                      aria-invalid={problem?.field === name || undefined}
                      onChange={(e) => set('address', { state: e.target.value })}
                    >
                      <option value="">Escolha</option>
                      {STATES.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                )
              })}
            </div>
          </>
        )}
      </div>

      <aside className="cart-summary">
        <ul className="order-lines">
          {items
            .filter((i) => i.available)
            .map(({ product, size, qty }) => (
              <li key={`${product.id}-${size}`}>
                {qty}x {product.name}, {size}
              </li>
            ))}
        </ul>
        <div className="totals">
          <Totals
            subtotal={subtotal}
            discounts={discounts.map(({ offer, amount }) => ({ title: offerTitle(offer), amount }))}
            shipping={shipping}
            total={total}
          />
        </div>
        <div role="alert">
          {problem && <p className="form-error">{problem.message}</p>}
          {problem?.reload && (
            <button type="button" className="link-underline" onClick={() => window.location.reload()}>
              Atualizar a página
            </button>
          )}
        </div>
        <button className="btn btn-solid" disabled={sending}>
          {sending ? 'Abrindo o pagamento…' : 'Ir para o pagamento'}
        </button>
        <p>Você paga com PIX ou cartão na página do Mercado Pago. A loja não vê os dados do seu cartão.</p>
        <p>
          <Link to="/privacidade" className="link-underline">
            O que a loja faz com os seus dados
          </Link>
        </p>
      </aside>
    </form>
  )
}

function TextField({ name, field, value, invalid, onChange }) {
  const { label, max, optional, type = 'text', inputMode, autoComplete } = field
  return (
    <label>
      {label}
      {optional && ' (opcional)'}
      <input
        name={name}
        type={type}
        inputMode={inputMode}
        autoComplete={autoComplete}
        maxLength={max}
        value={value}
        aria-invalid={invalid || undefined}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  )
}

function Choice({ value, checked, onChange, children }) {
  return (
    <label>
      <input type="radio" name="kind" value={value} checked={checked} onChange={onChange} />
      <span>{children}</span>
    </label>
  )
}
