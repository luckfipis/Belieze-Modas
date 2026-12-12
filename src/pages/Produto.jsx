import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { isSoldOut } from '../../shared/catalog.js'
import { inOffer, offerTitle } from '../../shared/offers.js'
import { useCart } from '../context/CartContext'
import { formatPrice } from '../lib/format'
import { categoryPath, offerPath, useSite } from '../lib/site'
import { useTitle } from '../lib/useTitle'
import ProductCard from '../components/ProductCard'
import ProductImage from '../components/ProductImage'
import SizePicker from '../components/SizePicker'
import NaoEncontrado from './NaoEncontrado'

export default function Produto() {
  const { id } = useParams()
  const { products } = useSite()
  const product = products.find((p) => String(p.id) === id)
  if (!product) return <NaoEncontrado />
  // A key zera o tamanho escolhido ao ir de um produto para outro.
  return <Detalhe key={product.id} product={product} />
}

function Detalhe({ product }) {
  const { addItem } = useCart()
  const { info, products, offers } = useSite()
  const soldOut = isSoldOut(product)
  const [size, setSize] = useState(null)
  const [missingSize, setMissingSize] = useState(false)
  useTitle(product.name)

  // Mesma categoria primeiro, depois o resto da coleção.
  const others = products.filter((p) => p.id !== product.id)
  const related = [
    ...others.filter((p) => p.category === product.category),
    ...others.filter((p) => p.category !== product.category),
  ].slice(0, 4)

  function choose(next) {
    setSize(next)
    setMissingSize(false)
  }

  function add() {
    if (!size) return setMissingSize(true)
    addItem(product, size)
  }

  return (
    <div className="page-top">
      <div className="product">
        <div className="gallery">
          {(product.images.length ? product.images : ['desenho']).map((src, i) => (
            <ProductImage key={src} product={product} index={i} large />
          ))}
        </div>

        <div className="product-info">
          <Link to={categoryPath(product.category)} className="product-category">
            {product.categoryName}
          </Link>
          <h1>{product.name}</h1>
          <p className="product-price">{formatPrice(product.price)}</p>
          {offers
            .filter((o) => inOffer(o, product))
            .map((o) => (
              <Link key={o.id} to={offerPath(o.id)} className="product-offer link-underline">
                {offerTitle(o)}
              </Link>
            ))}
          <p className="product-description">{product.description}</p>

          <SizePicker product={product} selected={size} onSelect={choose} />
          <p className="size-error" role="alert">
            {missingSize && 'Escolha um tamanho para adicionar.'}
          </p>
          <button className="btn btn-solid" onClick={add} disabled={soldOut}>
            {soldOut ? 'Esgotado' : 'Adicionar à sacola'}
          </button>
          <p className="product-note">Trocas: {info.exchanges}</p>
        </div>
      </div>

      {related.length > 0 && (
        <section>
          <div className="section-head">
            <h2>Você também pode gostar</h2>
          </div>
          <div className="grid" data-cols="4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
