import { formatPrice, formatShipping } from '../lib/format'

// discounts: [{ title, amount }]. shipping: centavos, ou undefined quando ainda não se sabe.
export default function Totals({ subtotal, discounts, shipping, total }) {
  return (
    <>
      {(discounts.length > 0 || shipping !== undefined) && (
        <div>
          <span>Subtotal</span>
          <span>{formatPrice(subtotal)}</span>
        </div>
      )}
      {discounts.map(({ title, amount }) => (
        <div key={title}>
          <span>{title}</span>
          <span>{formatPrice(-amount)}</span>
        </div>
      ))}
      {shipping !== undefined && (
        <div>
          <span>Entrega</span>
          <span>{formatShipping(shipping)}</span>
        </div>
      )}
      <div className="total">
        <span>Total</span>
        <span>{formatPrice(total)}</span>
      </div>
    </>
  )
}
