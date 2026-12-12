export default function SizePicker({ product, selected, onSelect }) {
  return (
    <div className="sizes" role="group" aria-label={`Tamanho de ${product.name}`}>
      {product.sizes.map(({ name, soldOut }) => (
        <button
          key={name}
          type="button"
          disabled={soldOut}
          aria-label={soldOut ? `${name}, esgotado` : undefined}
          aria-pressed={selected === name}
          onClick={() => onSelect(name)}
        >
          {name}
        </button>
      ))}
    </div>
  )
}
