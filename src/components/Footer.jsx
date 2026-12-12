import { Link } from 'react-router-dom'
import { categoryPath, useSite } from '../lib/site'

export default function Footer() {
  const { info, categories } = useSite()

  return (
    <footer className="footer" id="site-info">
      <div className="footer-cols">
        <nav aria-label="Categorias">
          <h2>Comprar</h2>
          <Link to="/catalogo/todos">Ver tudo</Link>
          {categories.map((c) => (
            <Link key={c.id} to={categoryPath(c.id)}>
              {c.name}
            </Link>
          ))}
        </nav>
        <div>
          <h2>Trocas</h2>
          <p>{info.exchanges}</p>
        </div>
        <div>
          <h2>Pagamento</h2>
          <p>{info.payment}</p>
        </div>
      </div>
      <p className="footer-legal">© {new Date().getFullYear()} Belieze. Todos os direitos reservados.</p>
    </footer>
  )
}
