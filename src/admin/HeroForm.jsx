import { useState } from 'react'
import defaultImage from '../assets/promo-banner.webp'
import { offerTitle } from '../../shared/offers.js'
import { FIELDS } from '../../shared/site.js'
import { api } from './api'
import Field from './Field'

const clamp = (n) => Math.min(100, Math.max(0, Math.round(n)))

export default function HeroForm({ hero, categories, offers, edit, onOffer, onFail }) {
  const [sending, setSending] = useState(false)
  const offer = offers.find((o) => o.id === hero.offer)

  async function upload(event) {
    const [file] = event.target.files
    event.target.value = '' // permite escolher a mesma foto de novo
    if (!file) return
    setSending(true)
    try {
      const { image, tone } = await api('POST', '/images', file)
      edit({ image, tone, focusX: 50, focusY: 20 })
    } catch (err) {
      onFail(err)
    }
    setSending(false)
  }

  function mark(event) {
    // Clique pelo teclado não tem posição; as setas cuidam desse caso.
    if (event.detail === 0) return
    const box = event.currentTarget.getBoundingClientRect()
    edit({
      focusX: clamp(((event.clientX - box.left) / box.width) * 100),
      focusY: clamp(((event.clientY - box.top) / box.height) * 100),
    })
  }

  function nudge(event) {
    const step = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[event.key]
    if (!step) return
    event.preventDefault()
    edit({ focusX: clamp(hero.focusX + step[0]), focusY: clamp(hero.focusY + step[1]) })
  }

  return (
    <section>
      <h1>Foto principal</h1>
      <p>É a primeira coisa que a cliente vê ao abrir o site.</p>

      <label className="adm-btn adm-upload" aria-disabled={sending}>
        {sending ? 'Enviando a foto…' : 'Trocar a foto'}
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} disabled={sending} />
      </label>

      <p className="adm-hint">Toque na foto em cima do rosto ou da peça. Essa parte aparece em qualquer tela.</p>
      <button
        type="button"
        className="adm-focus"
        onClick={mark}
        onKeyDown={nudge}
        aria-label="Ponto principal da foto. Use as setas do teclado para mover."
      >
        <img src={hero.image ?? defaultImage} alt="" />
        <span style={{ left: `${hero.focusX}%`, top: `${hero.focusY}%` }} />
      </button>

      <h2>Texto por cima da foto</h2>
      {offers.length > 0 && (
        <label>
          O que a foto anuncia
          <select value={offer?.id ?? ''} onChange={(e) => onOffer(Number(e.target.value) || null)}>
            <option value="">Um texto meu</option>
            {offers.map((o) => (
              <option key={o.id} value={o.id}>
                Oferta: {offerTitle(o)}
              </option>
            ))}
          </select>
        </label>
      )}
      {offer && <p className="adm-hint">O texto sai da oferta e muda junto com ela. Para mudar, abra Ofertas.</p>}
      {(offer ? ['button'] : ['title', 'subtitle', 'button']).map((name) => (
        <Field key={name} field={FIELDS.hero[name]} value={hero[name]} onChange={(value) => edit({ [name]: value })} />
      ))}
      {!offer && (
        <label>
          O botão leva para
          <select value={hero.link} onChange={(e) => edit({ link: e.target.value })}>
            <option value="todos">Todas as peças</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
    </section>
  )
}
