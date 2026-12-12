import GarmentSketch from './GarmentSketch'

// `large` é para a página da peça. Nas listas vai a versão leve, que abre rápido no celular.
export default function ProductImage({ product, index = 0, large = false }) {
  const src = product.images[index]

  return (
    <div className="product-image">
      {src ? (
        <img src={large ? src : `${src}/pequena`} alt={product.name} loading={large && index === 0 ? 'eager' : 'lazy'} />
      ) : (
        <GarmentSketch product={product} />
      )}
    </div>
  )
}
