// `field` vem das listas de campos em shared/, as mesmas que o servidor usa para conferir.
export default function Field({ field, value, onChange, onFocus }) {
  const { label, max } = field
  const Tag = max > 80 ? 'textarea' : 'input'

  return (
    <label>
      {label}
      <Tag value={value} maxLength={max} onFocus={onFocus} onChange={(e) => onChange(e.target.value)} />
      <small>
        {value.length} de {max} letras
      </small>
    </label>
  )
}
