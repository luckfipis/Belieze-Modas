const money = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 })

// Como nos aplicativos de banco: os números entram pela direita e a vírgula se ajeita sozinha.
export default function PriceField({ label = 'Preço em reais', hint, value, onChange }) {
  return (
    <label>
      {label}
      <input
        inputMode="numeric"
        placeholder="0,00"
        value={value ? money.format(value / 100) : ''}
        onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, '').slice(0, 7)))}
      />
      <small>{hint ?? 'Digite só os números, com os centavos. A vírgula entra sozinha.'}</small>
    </label>
  )
}
