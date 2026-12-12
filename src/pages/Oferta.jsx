import { useParams } from 'react-router-dom'
import { inOffer, offerRule, offerTitle } from '../../shared/offers.js'
import ProductCard from '../components/ProductCard'
import { useSite } from '../lib/site'
import { useTitle } from '../lib/useTitle'
import NaoEncontrado from './NaoEncontrado'

export default function Oferta() {
  const { id } = useParams()
  const { offers } = useSite()
  const offer = offers.find((o) => String(o.id) === id)
  return offer ? <Pecas offer={offer} /> : <NaoEncontrado />
}

function Pecas({ offer }) {
  const { products } = useSite()
  useTitle(offerTitle(offer))

  return (
    <div className="page-top">
      <div className="offer-head">
        <h1>{offerTitle(offer)}</h1>
        <p>{offerRule(offer)} O desconto aparece na sacola.</p>
      </div>
      <div className="grid" data-cols="4">
        {products
          .filter((p) => inOffer(offer, p))
          .map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
      </div>
    </div>
  )
}
