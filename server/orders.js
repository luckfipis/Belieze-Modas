import { randomBytes } from 'node:crypto'

// Pedido não pago guarda dados pessoais à toa, então some depois deste prazo.
const KEEP_UNPAID_DAYS = 30

export const deleteUnpaid = (db) =>
  db.query(
    `DELETE FROM orders WHERE payment_status NOT IN ('approved', 'refunded') AND created_at < now() - $1 * interval '1 day'`,
    [KEEP_UNPAID_DAYS]
  )

export async function createOrder(db, { order, customer, kind, address }) {
  // O código faz parte do endereço do pedido e é a única coisa que a cliente precisa para ver a situação.
  const token = randomBytes(24).toString('base64url')
  const [{ id }] = await db.query(
    `INSERT INTO orders (token, items, discounts, subtotal, shipping, total, customer, kind, address)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
    [
      token, JSON.stringify(order.items), JSON.stringify(order.discounts), order.subtotal, order.shipping, order.total,
      JSON.stringify(customer), kind, address && JSON.stringify(address),
    ]
  )
  return { id, token, ...order, customer }
}

// Passa para o pedido o que o Mercado Pago diz sobre um pagamento. Pode ser chamada
// várias vezes com o mesmo pagamento, e os avisos podem chegar fora de ordem.
export async function applyPayment(db, payment) {
  const [order] = await db.query('SELECT id, total FROM orders WHERE token = $1', [payment.orderToken ?? ''])
  if (!order) return
  const { id, status, method } = payment

  if (status === 'approved') {
    if (payment.cents < order.total) {
      console.error(`Pedido ${order.id}: pagamento ${id} de ${payment.cents} centavos, mas o total é ${order.total}.`)
      return
    }
    const [paid] = await db.query(
      `UPDATE orders SET payment_status = 'approved', payment_id = $2, payment_method = $3, paid_at = COALESCE(paid_at, now())
       WHERE id = $1 AND (payment_status NOT IN ('approved', 'refunded') OR payment_id = $2) RETURNING id`,
      [order.id, id, method]
    )
    // A cliente pagou de novo um pedido já pago: a dona precisa devolver este.
    if (!paid) {
      await db.query('UPDATE orders SET extra_payment_id = $2 WHERE id = $1 AND payment_id <> $2', [order.id, id])
      console.error(`Pedido ${order.id}: pago duas vezes, o pagamento ${id} sobrou.`)
    }
  } else if (status === 'refunded') {
    await db.query(
      `UPDATE orders SET payment_status = 'refunded', payment_id = $2, payment_method = $3
       WHERE id = $1 AND (payment_id = $2 OR payment_id IS NULL)`,
      [order.id, id, method]
    )
    await db.query('UPDATE orders SET extra_payment_id = NULL WHERE id = $1 AND extra_payment_id = $2', [order.id, id])
  } else {
    await db.query(
      `UPDATE orders SET payment_status = $2 WHERE id = $1 AND payment_status IN ('new', 'pending', 'rejected')`,
      [order.id, status]
    )
  }
}

// Pergunta ao Mercado Pago, para o pedido ficar certo mesmo se o aviso automático não chegar.
export async function refreshOrder(db, payments, token) {
  const [order] = await db.query(
    `UPDATE orders SET checked_at = now()
     WHERE token = $1 AND payment_status IN ('new', 'pending', 'rejected')
       AND (checked_at IS NULL OR checked_at < now() - interval '4 seconds')
     RETURNING token`,
    [token]
  )
  if (!order || !payments) return
  for (const payment of await payments.findPayments(token)) await applyPayment(db, payment)
}
