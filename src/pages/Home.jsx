import { Link } from 'react-router-dom'
import { categoryPath, useSite } from '../lib/site'
import { useTitle } from '../lib/useTitle'
import ProductCard from '../components/ProductCard'
import PromoBanner from '../components/PromoBanner'
import Reveal from '../components/Reveal'

export default function Home() {
  const { home, categories, products } = useSite()
  useTitle()
  const destaques = products.filter((p) => p.featured)

  return (
    <>
      <PromoBanner />

      <Reveal>
        <section className="statement" id="site-home">
          <h1>{home.title}</h1>
          <p>{home.text}</p>
        </section>
      </Reveal>

      {destaques.length > 0 && (
        <section id="site-featured">
          <div className="section-head">
            <h2>Mais procurados</h2>
            <Link to="/catalogo/todos" className="link-underline">
              Ver tudo
            </Link>
          </div>
          <div className="grid" data-cols="4">
            {destaques.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      <nav className="category-list" id="site-categories" aria-label="Categorias da coleção">
        {categories.map((c) => (
          <Link key={c.id} to={categoryPath(c.id)}>
            {c.name}
          </Link>
        ))}
      </nav>
    </>
  )
}
