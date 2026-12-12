// Compara pelo conteúdo. A ordem dos campos não conta, porque o banco devolve em outra ordem.
export function same(a, b) {
  if (a === b) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((k) => same(a[k], b[k]))
}
