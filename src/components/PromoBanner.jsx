import { Link } from 'react-router-dom'
import { offerScope, offerTitle } from '../../shared/offers.js'
import defaultImage from '../assets/promo-banner.webp'
import { categoryPath, offerPath, useSite } from '../lib/site'

export default function PromoBanner() {
  const site = useSite()
  const { hero } = site
  // O texto sai da própria oferta, então a foto nunca promete um desconto que a sacola não dá.
  const offer = site.offers.find((o) => o.id === hero.offer)
  const title = offer ? offerTitle(offer) : hero.title
  const subtitle = offer ? offerScope(offer, site) : hero.subtitle

  return (
    <Link to={offer ? offerPath(offer.id) : categoryPath(hero.link)} className="hero" id="site-hero">
      <img src={hero.image ?? defaultImage} alt="" style={{ objectPosition: `${hero.focusX}% ${hero.focusY}%` }} />
      <div className="hero-text">
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
        <span className="link-underline">{hero.button}</span>
      </div>
    </Link>
  )
}
