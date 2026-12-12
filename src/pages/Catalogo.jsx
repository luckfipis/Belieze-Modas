import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { slug } from '../../shared/catalog.js'
import { categoryPath, useSite } from '../lib/site'
import { useTitle } from '../lib/useTitle'
import ProductCard from '../components/ProductCard'
import NaoEncontrado from './NaoEncontrado'

const VIEWS = [
  { cols: 2, label: 'Peças grandes' },
  { cols: 4, label: 'Peças médias' },
  { cols: 6, label: 'Peças pequenas' },
]

export default function Catalogo() {
  const { categoria } = useParams()
  const { categories } = useSite()
  if (categoria === 'todos') return <Lista />
  // slug: aceita também os endereços antigos, como /catalogo/Calças.
  const ativa = categories.find((c) => c.id === slug(categoria))
  return ativa ? <Lista ativa={ativa} /> : <NaoEncontrado />
}

function Lista({ ativa }) {
  const { categories, products } = useSite()
  const [cols, setCols] = useState(4)
  const titulo = ativa?.name ?? 'Todas as peças'
  const lista = ativa ? products.filter((p) => p.category === ativa.id) : products
  useTitle(titulo)

  return (
    <div className="page-top">
      <h1 className="sr-only">{titulo}</h1>
      <div className="catalog-bar">
        <nav aria-label="Filtrar por categoria">
          <Link to="/catalogo/todos" aria-current={!ativa ? 'page' : undefined}>
            Ver tudo
          </Link>
          {categories.map((c) => (
            <Link key={c.id} to={categoryPath(c.id)} aria-current={ativa?.id === c.id ? 'page' : undefined}>
              {c.name}
            </Link>
          ))}
        </nav>
        <div className="views" role="group" aria-label="Tamanho das peças na tela">
          {VIEWS.map((v, i) => (
            <button key={v.cols} aria-label={v.label} aria-pressed={cols === v.cols} onClick={() => setCols(v.cols)}>
              {Array.from({ length: i + 1 }, (_, n) => (
                <i key={n} />
              ))}
            </button>
          ))}
        </div>
      </div>

      {lista.length === 0 && <p className="catalog-empty">Ainda não há peças aqui.</p>}
      <div className="grid" data-cols={cols}>
        {lista.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </div>
  )
}
