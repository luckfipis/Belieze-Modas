import { useSearchParams } from 'react-router-dom'
import { normalize } from '../../shared/catalog.js'
import { useSite } from '../lib/site'
import { useTitle } from '../lib/useTitle'
import ProductCard from '../components/ProductCard'

function search(products, q) {
  const words = normalize(q).split(/\s+/).filter(Boolean)
  return products.filter((p) => {
    const text = normalize(`${p.name} ${p.categoryName} ${p.description}`)
    return words.every((w) => text.includes(w))
  })
}

function statusText(q, total) {
  if (!q.trim()) return 'Toda a coleção'
  if (total === 0) return `Nada encontrado para “${q}”. Tente outra palavra.`
  return total === 1 ? '1 peça' : `${total} peças`
}

export default function Buscar() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const { products } = useSite()
  const results = search(products, q)
  useTitle('Buscar')

  return (
    <div className="page-top">
      <h1 className="sr-only">Buscar</h1>
      <form className="search" role="search" onSubmit={(e) => e.preventDefault()}>
        <input
          type="search"
          value={q}
          onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })}
          placeholder="O que você procura?"
          aria-label="O que você procura?"
          autoFocus
        />
      </form>

      <p className="search-status" role="status">
        {statusText(q, results.length)}
      </p>

      <div className="grid" data-cols="4">
        {results.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </div>
  )
}
