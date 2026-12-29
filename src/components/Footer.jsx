import { Link } from 'react-router-dom'
import { shippingText } from '../lib/format'
import { categoryPath, useSite } from '../lib/site'

export default function Footer() {
  const { info, categories, delivery } = useSite()
  const phone = info.whatsapp.replace(/\D/g, '')
  const company = [info.company, info.address].filter(Boolean).join(', ')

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
        {(delivery.ship || delivery.pickup) && (
          <div>
            <h2>Entrega</h2>
            {delivery.ship && (
              <p>
                {shippingText(delivery)}. {delivery.days}
              </p>
            )}
            {delivery.pickup && <p>Retirada: {delivery.pickupInfo}</p>}
          </div>
        )}
        <div>
          <h2>Trocas</h2>
          <p>{info.exchanges}</p>
        </div>
        <div>
          <h2>Pagamento</h2>
          <p>{info.payment}</p>
        </div>
        {(info.email || phone) && (
          <div>
            <h2>Contato</h2>
            {phone && (
              <a href={`https://wa.me/${phone.length > 11 ? phone : `55${phone}`}`} target="_blank" rel="noreferrer">
                WhatsApp {info.whatsapp}
              </a>
            )}
            {info.email && <a href={`mailto:${info.email}`}>{info.email}</a>}
          </div>
        )}
      </div>
      <div className="footer-legal">
        <Link to="/privacidade">Privacidade</Link>
        {company && <p>{company}</p>}
        <p>© {new Date().getFullYear()} Belieze. Todos os direitos reservados.</p>
      </div>
    </footer>
  )
}
