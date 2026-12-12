import { useState } from 'react'
import { api } from './api'

export default function Login({ access, onEnter }) {
  const { needsSetup, needsCode } = access
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  async function submit(event) {
    event.preventDefault()
    const form = Object.fromEntries(new FormData(event.currentTarget))
    setError('')
    setSending(true)
    try {
      onEnter(await api('POST', needsSetup ? '/setup' : '/login', form))
    } catch (err) {
      setError(err.message)
      setSending(false)
    }
  }

  return (
    <div className="adm adm-center">
      <form className="adm-login" onSubmit={submit}>
        <p className="adm-logo">BELIEZE</p>
        <h1>{needsSetup ? 'Crie seu acesso' : 'Entrar no painel'}</h1>
        {needsSetup && <p>Você vai usar este e-mail e esta senha sempre que quiser mudar o site.</p>}

        <label>
          E-mail
          <input name="email" type="email" autoComplete="username" required autoFocus />
        </label>
        <label>
          Senha
          <input
            name="password"
            type="password"
            autoComplete={needsSetup ? 'new-password' : 'current-password'}
            minLength={needsSetup ? 10 : undefined}
            required
          />
          {needsSetup && <small>Pelo menos 10 letras ou números</small>}
        </label>
        {needsCode && (
          <label>
            Código de instalação
            <input name="code" autoComplete="off" required />
            <small>Quem montou o site tem esse código</small>
          </label>
        )}

        <p className="adm-error" role="alert">
          {error}
        </p>
        <button className="adm-btn adm-btn-main" disabled={sending}>
          {needsSetup ? 'Criar acesso' : 'Entrar'}
        </button>
      </form>
    </div>
  )
}
