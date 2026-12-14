import { useState } from 'react'
import { api } from './api'

export default function PasswordForm({ onSignedOut }) {
  const [status, setStatus] = useState(null) // { error } ou { ok }
  const [saving, setSaving] = useState(false)

  async function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    setStatus(null)
    setSaving(true)
    try {
      await api('POST', '/password', Object.fromEntries(new FormData(form)))
      form.reset()
      setStatus({ ok: 'Senha trocada. Os outros aparelhos saíram do painel.' })
    } catch (err) {
      if (err.status === 401) return onSignedOut()
      setStatus({ error: err.message })
    }
    setSaving(false)
  }

  return (
    <form onSubmit={submit}>
      <h1>Trocar a senha</h1>
      <p>Troque se perder o celular ou achar que alguém descobriu a senha. Todos os outros aparelhos saem do painel na hora.</p>
      <label>
        Senha atual
        <input name="password" type="password" autoComplete="current-password" required />
      </label>
      <label>
        Senha nova
        <input name="next" type="password" autoComplete="new-password" minLength={10} required />
        <small>Pelo menos 10 letras. Três ou quatro palavras soltas são fáceis de lembrar e difíceis de adivinhar.</small>
      </label>
      <p role="status" className={status?.error ? 'adm-error adm-none' : 'adm-none'}>
        {status?.error ?? status?.ok}
      </p>
      <button className="adm-btn adm-btn-main" disabled={saving}>
        Trocar a senha
      </button>
    </form>
  )
}
