import { useEffect, useState } from 'react'
import defaultImage from '../assets/promo-banner.webp'
import { api } from './api'
import { same } from './same'

const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeStyle: 'short' })

// Cada parte volta sozinha: recuperar uma foto antiga não pode desfazer preços e peças novas.
const PARTS = [
  { label: 'Foto principal', keys: ['hero'] },
  { label: 'Textos', keys: ['home', 'info'] },
  { label: 'Peças e abas', keys: ['categories', 'products'] },
  { label: 'Ofertas', keys: ['offers'] },
  { label: 'Entrega', keys: ['delivery'] },
]

const different = (a, b) => PARTS.filter(({ keys }) => keys.some((k) => !same(a[k], b[k])))

export default function History({ draft, published, onRestore, onFail }) {
  const [versions, setVersions] = useState(null)

  useEffect(() => {
    api('GET', '/versions').then(setVersions, onFail)
  }, [published])

  return (
    <section>
      <h1>Histórico</h1>
      <p>Cada vez que você publica, o site fica guardado aqui. Escolha o que quer trazer de volta e depois publique.</p>
      <ul className="adm-history">
        {versions?.map((v, i) => (
          <li key={v.id}>
            <img src={v.site.hero.image ? `${v.site.hero.image}/pequena` : defaultImage} alt="" />
            <div>
              <strong>{v.publishedAt ? date.format(new Date(v.publishedAt)) : 'Site original'}</strong>
              {i === 0 && <span>É o que está no site agora.</span>}
              <span>{changesSince(v, versions[i + 1])}</span>
              <Restore version={v} draft={draft} onRestore={onRestore} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Restore({ version, draft, onRestore }) {
  const parts = different(version.site, draft)
  if (!parts.length) return null

  return (
    <div className="adm-restore" role="group" aria-label="Trazer de volta">
      Trazer de volta:
      {parts.map(({ label, keys }) => (
        <button
          key={label}
          className="adm-link"
          onClick={() => onRestore(Object.fromEntries(keys.map((k) => [k, version.site[k]])), label)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

function changesSince(version, previous) {
  // O servidor manda só as últimas versões, então a mais antiga não tem com o que comparar.
  if (!previous?.publishedAt) return ''
  const parts = different(version.site, previous.site)
  return parts.length ? `Mudou: ${parts.map((p) => p.label.toLowerCase()).join(', ')}.` : ''
}
