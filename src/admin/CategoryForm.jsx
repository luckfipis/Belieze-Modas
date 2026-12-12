import { useState } from 'react'
import { CATALOG_FIELDS, LIMITS, newCategory, normalize } from '../../shared/catalog.js'

const { max } = CATALOG_FIELDS.category

export default function CategoryForm({ site, edit, onMessage }) {
  const { categories, products } = site
  const [name, setName] = useState('')

  const set = (id, change) => edit((list) => list.map((c) => (c.id === id ? { ...c, ...change } : c)))
  const countOf = (id) => products.filter((p) => p.category === id).length

  function create(event) {
    event.preventDefault()
    if (!name.trim()) return
    if (categories.some((c) => normalize(c.name) === normalize(name))) {
      return onMessage({ error: `Já existe uma aba chamada “${name.trim()}”.` })
    }
    edit((list) => [...list, newCategory(name, list)])
    setName('')
  }

  function move(index, step) {
    edit((list) => {
      const next = [...list]
      next[index] = list[index + step]
      next[index + step] = list[index]
      return next
    })
  }

  function warnAboutButton(id) {
    if (site.hero.link !== id) return
    onMessage({ ok: 'O botão da foto principal levava para esta aba. Agora leva para todas as peças.' })
  }

  function toggle({ id, hidden }) {
    set(id, { hidden: !hidden })
    if (!hidden) warnAboutButton(id)
  }

  function remove(category) {
    const count = countOf(category.id)
    if (count) {
      const pieces = count === 1 ? 'a peça' : `as ${count} peças`
      return onMessage({
        error: `Antes de apagar, mude ${pieces} de “${category.name}” para outra aba. Para só tirar do site, use Esconder.`,
      })
    }
    if (categories.length === 1) return onMessage({ error: 'O menu precisa ter pelo menos uma aba.' })
    edit((list) => list.filter((c) => c.id !== category.id))
    warnAboutButton(category.id)
  }

  return (
    <section>
      <h1>Abas do menu</h1>
      <p>São as divisões da loja. Aparecem no site nesta ordem.</p>

      <ul className="adm-categories">
        {categories.map((c, i) => (
          <li key={c.id}>
            <div className="adm-order">
              <button onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Subir ${c.name}`}>
                <Arrow d="M5 15l7-7 7 7" />
              </button>
              <button onClick={() => move(i, 1)} disabled={i === categories.length - 1} aria-label={`Descer ${c.name}`}>
                <Arrow d="M5 9l7 7 7-7" />
              </button>
            </div>
            <div>
              <input value={c.name} maxLength={max} onChange={(e) => set(c.id, { name: e.target.value })} aria-label="Nome da aba" />
              <div className="adm-row">
                <small>
                  {countText(countOf(c.id))}
                  {c.hidden && ', escondida do site'}
                </small>
                <button className="adm-link" onClick={() => toggle(c)} aria-label={`${c.hidden ? 'Mostrar' : 'Esconder'} ${c.name}`}>
                  {c.hidden ? 'Mostrar' : 'Esconder'}
                </button>
                <button className="adm-link" onClick={() => remove(c)} aria-label={`Apagar ${c.name}`}>
                  Apagar
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <p className="adm-hint">Esconder uma aba tira do site também as peças dela.</p>

      {categories.length < LIMITS.categories && (
        <form className="adm-add" onSubmit={create}>
          <label>
            Nova aba
            <input value={name} maxLength={max} placeholder="Moda praia" onChange={(e) => setName(e.target.value)} />
          </label>
          <button className="adm-btn">Criar aba</button>
        </form>
      )}
    </section>
  )
}

function countText(count) {
  if (count === 0) return 'Nenhuma peça'
  return count === 1 ? '1 peça' : `${count} peças`
}

function Arrow({ d }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}
