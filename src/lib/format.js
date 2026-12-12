const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

// Os preços são guardados em centavos, para as contas fecharem certinho.
export const formatPrice = (cents) => brl.format(cents / 100)

export const formatShipping = (cents) => (cents ? formatPrice(cents) : 'Grátis')

// "R$ 20,00, grátis a partir de R$ 300,00"
export function shippingText({ price, freeFrom }) {
  if (!price) return 'Grátis'
  return freeFrom ? `${formatPrice(price)}, grátis a partir de ${formatPrice(freeFrom)}` : formatPrice(price)
}
