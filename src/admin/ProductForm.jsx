import { useState } from 'react'
import { CATALOG_FIELDS, COMMON_SIZES, LIMITS, sortSizes } from '../../shared/catalog.js'
import { api } from './api'
import Field from './Field'

const FIELDS = CATALOG_FIELDS.product

// `edit` recebe uma função (peça atual -> o que muda), porque as fotos terminam de subir
// depois, quando a dona já pode ter mexido em outros campos.
export default function ProductForm({ product, categories, edit, onBack, onDelete, onFail }) {
  const set = (change) => edit(() => change)
  const category = categories.find((c) => c.id === product.category)

  function remove() {
    if (window.confirm(`Apagar “${product.name || 'esta peça'}”?`)) onDelete()
  }

  return (
    <section>
      <button className="adm-back" onClick={onBack}>
        Voltar para as peças
      </button>
      <h1>{product.name || 'Nova peça'}</h1>

      <Photos images={product.images} edit={edit} onFail={onFail} />

      <h2>Sobre a peça</h2>
      <Field field={FIELDS.name} value={product.name} onChange={(name) => set({ name })} />
      <PriceField value={product.price} onChange={(price) => set({ price })} />
      <label>
        Aba do menu
        <select value={product.category} onChange={(e) => set({ category: e.target.value })}>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <Field field={FIELDS.description} value={product.description} onChange={(description) => set({ description })} />

      <Sizes sizes={product.sizes} onChange={(sizes) => set({ sizes })} />

      <h2>Onde aparece</h2>
      <label className="adm-check">
        <input type="checkbox" checked={!product.hidden} onChange={(e) => set({ hidden: !e.target.checked })} />
        Mostrar no site
      </label>
      {!product.hidden && category?.hidden && (
        <p className="adm-hint">A aba {category.name} está escondida, então esta peça também não aparece.</p>
      )}
      <label className="adm-check">
        <input type="checkbox" checked={product.featured} onChange={(e) => set({ featured: e.target.checked })} />
        Colocar em “Mais procurados”, na página inicial
      </label>

      <button className="adm-btn adm-delete" onClick={remove}>
        Apagar peça
      </button>
    </section>
  )
}

function Photos({ images, edit, onFail }) {
  const [sending, setSending] = useState('')
  const room = LIMITS.photos - images.length

  async function upload(event) {
    const files = [...event.target.files]
    event.target.value = '' // permite escolher a mesma foto de novo
    const accepted = files.slice(0, room)
    try {
      for (const [i, file] of accepted.entries()) {
        setSending(accepted.length > 1 ? `Enviando foto ${i + 1} de ${accepted.length}…` : 'Enviando a foto…')
        const { image } = await api('POST', '/images', file)
        edit((p) => ({ images: [...p.images, image] }))
      }
      if (files.length > room) {
        onFail(new Error(`Cada peça pode ter até ${LIMITS.photos} fotos. As que passaram disso ficaram de fora.`))
      }
    } catch (err) {
      onFail(err)
    }
    setSending('')
  }

  const remove = (image) => edit((p) => ({ images: p.images.filter((i) => i !== image) }))
  const makeCover = (image) => edit((p) => ({ images: [image, ...p.images.filter((i) => i !== image)] }))

  return (
    <>
      <h2>Fotos</h2>
      <p>Use fotos em pé. A primeira é a capa, que aparece nas listas.</p>
      {images.length > 0 && (
        <ul className="adm-photos">
          {images.map((image, i) => (
            <li key={image}>
              <img src={`${image}/pequena`} alt={`Foto ${i + 1}`} />
              {i === 0 ? <span>Capa</span> : <button onClick={() => makeCover(image)}>Virar capa</button>}
              <button onClick={() => remove(image)} aria-label={`Tirar foto ${i + 1}`}>
                Tirar
              </button>
            </li>
          ))}
        </ul>
      )}
      {room > 0 || sending ? (
        <label className="adm-btn adm-upload" aria-disabled={Boolean(sending)}>
          {sending || 'Colocar fotos'}
          <input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={upload} disabled={Boolean(sending)} />
        </label>
      ) : (
        <p className="adm-hint">Esta peça já tem {LIMITS.photos} fotos. Tire uma para colocar outra.</p>
      )}
    </>
  )
}

const money = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2 })

// Como nos aplicativos de banco: os números entram pela direita e a vírgula se ajeita sozinha.
function PriceField({ value, onChange }) {
  return (
    <label>
      Preço em reais
      <input
        inputMode="numeric"
        placeholder="0,00"
        value={value ? money.format(value / 100) : ''}
        onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, '').slice(0, 7)))}
      />
      <small>Digite só os números, com os centavos. A vírgula entra sozinha.</small>
    </label>
  )
}

function Sizes({ sizes, onChange }) {
  const [other, setOther] = useState('')
  const names = sizes.map((s) => s.name)
  const options = sortSizes([...new Set([...COMMON_SIZES, ...names])].map((name) => ({ name })))
  const allGone = sizes.length > 0 && sizes.every((s) => s.soldOut)

  function toggle(name) {
    onChange(names.includes(name) ? sizes.filter((s) => s.name !== name) : sortSizes([...sizes, { name, soldOut: false }]))
  }

  function addOther(event) {
    event.preventDefault()
    const typed = other.trim().toUpperCase()
    // "único" digitado à mão é o mesmo "Único" da lista.
    const name = COMMON_SIZES.find((s) => s.toUpperCase() === typed) ?? typed
    if (name && !names.includes(name)) toggle(name)
    setOther('')
  }

  return (
    <>
      <h2>Tamanhos</h2>
      <p>Marque os tamanhos que a peça tem.</p>
      <div className="adm-chips" role="group" aria-label="Tamanhos que a peça tem">
        {options.map(({ name }) => (
          <button key={name} type="button" aria-pressed={names.includes(name)} onClick={() => toggle(name)}>
            {name}
          </button>
        ))}
      </div>
      <form className="adm-add" onSubmit={addOther}>
        <label>
          Outro tamanho
          <input value={other} maxLength={CATALOG_FIELDS.size.max} placeholder="38" onChange={(e) => setOther(e.target.value)} />
        </label>
        <button className="adm-btn">Incluir</button>
      </form>

      {sizes.length > 0 && (
        <>
          <h2>Acabou algum?</h2>
          <p>Marque os esgotados. Eles aparecem riscados no site e ninguém consegue colocar na sacola.</p>
          <div className="adm-chips adm-chips-gone" role="group" aria-label="Tamanhos esgotados">
            {sizes.map(({ name, soldOut }) => (
              <button
                key={name}
                type="button"
                aria-pressed={soldOut}
                onClick={() => onChange(sizes.map((s) => (s.name === name ? { ...s, soldOut: !soldOut } : s)))}
              >
                {name}
              </button>
            ))}
          </div>
          <button className="adm-link" onClick={() => onChange(sizes.map((s) => ({ ...s, soldOut: !allGone })))}>
            {allGone ? 'Chegou tudo de novo' : 'Acabou tudo'}
          </button>
        </>
      )}
    </>
  )
}
