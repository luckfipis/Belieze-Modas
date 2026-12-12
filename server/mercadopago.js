// Cobrança pelo Checkout Pro: a cliente paga na página do Mercado Pago,
// então nenhum dado de cartão passa por este servidor.

const DAY = 24 * 60 * 60 * 1000
const API = 'https://api.mercadopago.com'

const STATUS = {
  approved: 'approved',
  pending: 'pending', in_process: 'pending', authorized: 'pending', in_mediation: 'approved',
  rejected: 'rejected', cancelled: 'rejected',
  refunded: 'refunded', charged_back: 'refunded',
}

// `siteUrl` é o endereço público da loja. Devolve null se a loja ainda não tem a chave.
export function createMercadoPago({ token = '', siteUrl = '', api = API }) {
  if (!/^(APP_USR|TEST)-/.test(token)) return null

  async function request(method, path, body) {
    const res = await fetch(api + path, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body && { 'Content-Type': 'application/json' }) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    })
    if (res.ok) return res.json()
    const err = new Error(`Mercado Pago respondeu ${res.status} em ${path.split('?')[0]}: ${(await res.text()).slice(0, 300)}`)
    err.notFound = res.status === 404
    throw err
  }

  return {
    // Devolve o endereço da página onde a cliente paga.
    async createCheckout({ id, token: orderToken, items, shipping, total, customer }) {
      const [firstName, ...rest] = customer.name.split(/\s+/)
      const back = `${siteUrl}/pedido/${orderToken}`
      const expires = new Date(Date.now() + DAY).toISOString().replace('Z', '+00:00')
      const item = (title, cents, description) => ({
        title, description, quantity: 1, currency_id: 'BRL', category_id: 'fashion', unit_price: cents / 100,
      })
      const preference = await request('POST', '/checkout/preferences', {
        // As peças vão em um item só: o desconto da oferta não divide certo em centavos por peça.
        items: [
          item(`Belieze, pedido ${id}`, total - shipping, items.map((i) => `${i.qty}x ${i.name} ${i.size}`).join(', ').slice(0, 250)),
          ...(shipping ? [item('Entrega', shipping)] : []),
        ],
        payer: {
          name: firstName,
          surname: rest.join(' '),
          email: customer.email,
          phone: { area_code: customer.phone.slice(0, 2), number: customer.phone.slice(2) },
          identification: { type: 'CPF', number: customer.cpf },
        },
        external_reference: orderToken,
        payment_methods: { excluded_payment_types: [{ id: 'ticket' }, { id: 'atm' }] }, // sem boleto e lotérica
        // Depois de um dia o link não vale mais, para ninguém pagar um preço antigo.
        expires: true,
        expiration_date_to: expires,
        date_of_expiration: expires,
        // O Mercado Pago não aceita endereço local.
        ...(siteUrl.startsWith('https://') && {
          back_urls: { success: back, pending: back, failure: back },
          auto_return: 'approved',
          notification_url: `${siteUrl}/api/pagamentos/aviso?source_news=webhooks`,
        }),
      })
      return preference.init_point
    },

    async getPayment(id) {
      try {
        return read(await request('GET', `/v1/payments/${id}`))
      } catch (err) {
        if (err.notFound) return null
        throw err
      }
    },

    async findPayments(orderToken) {
      const query = new URLSearchParams({ external_reference: orderToken, sort: 'date_created', criteria: 'asc' })
      const { results } = await request('GET', `/v1/payments/search?${query}`)
      return results.map(read)
    },
  }
}

const read = (payment) => ({
  id: String(payment.id),
  orderToken: payment.external_reference,
  status: STATUS[payment.status] ?? 'pending',
  cents: payment.currency_id === 'BRL' ? Math.round(payment.transaction_amount * 100) : 0,
  method: payment.payment_type_id,
})
