import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { priceCart } from '../../shared/offers.js'
import { useSite } from '../lib/site'

const CartContext = createContext(null)
const STORAGE_KEY = 'belieze:sacola'

// Só guardamos id, tamanho e quantidade. Nome e preço vêm sempre do catálogo,
// então uma sacola antiga nunca mostra preço desatualizado.
function loadEntries() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
    if (!Array.isArray(saved)) return []
    return saved.filter(
      (e) =>
        Number.isInteger(e?.qty) && e.qty > 0 && Number.isInteger(e.id) && typeof e.size === 'string'
    )
  } catch {
    return []
  }
}

export function CartProvider({ children }) {
  const { products, offers } = useSite()
  const [entries, setEntries] = useState(loadEntries) // { id, size, qty }
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
    } catch {
      // Navegação privada ou armazenamento cheio: a sacola segue só em memória.
    }
  }, [entries])

  function addItem(product, size) {
    setEntries((prev) => {
      const exists = prev.some((e) => e.id === product.id && e.size === size)
      if (!exists) return [...prev, { id: product.id, size, qty: 1 }]
      return prev.map((e) => (e.id === product.id && e.size === size ? { ...e, qty: e.qty + 1 } : e))
    })
    setIsOpen(true)
  }

  function removeItem(id, size) {
    setEntries((prev) => prev.filter((e) => !(e.id === id && e.size === size)))
  }

  function updateQty(id, size, qty) {
    if (qty < 1) return removeItem(id, size)
    setEntries((prev) => prev.map((e) => (e.id === id && e.size === size ? { ...e, qty } : e)))
  }

  // Peça apagada ou escondida some da sacola. Tamanho que acabou continua na lista, com aviso, mas não é cobrado.
  const items = useMemo(
    () =>
      entries.flatMap(({ id, size, qty }) => {
        const product = products.find((p) => p.id === id)
        if (!product) return []
        const available = product.sizes.some((s) => s.name === size && !s.soldOut)
        return [{ product, size, qty, available }]
      }),
    [entries, products]
  )
  const forSale = items.filter((i) => i.available)
  const price = priceCart(forSale, offers) // subtotal, discounts, next, total
  const count = forSale.reduce((sum, i) => sum + i.qty, 0)

  return (
    <CartContext.Provider
      value={{ items, addItem, removeItem, updateQty, ...price, count, isOpen, setIsOpen }}
    >
      {children}
    </CartContext.Provider>
  )
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart precisa estar dentro de <CartProvider>')
  return ctx
}
