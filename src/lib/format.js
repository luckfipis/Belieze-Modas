const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

// Os preços são guardados em centavos, para as contas fecharem certinho.
export const formatPrice = (cents) => brl.format(cents / 100)
