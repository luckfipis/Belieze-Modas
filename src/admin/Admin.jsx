import { useCallback, useEffect, useState } from 'react'
import { useTitle } from '../lib/useTitle'
import { api } from './api'
import Editor from './Editor'
import Login from './Login'
import './admin.css'

export default function Admin() {
  useTitle('Painel')
  const [access, setAccess] = useState(null) // { email } ou { needsSetup, needsCode }
  const [error, setError] = useState('')
  const [published, setPublished] = useState(null)
  // O rascunho mora aqui para não se perder se a sessão terminar no meio da edição.
  const [draft, setDraft] = useState(null)

  const load = useCallback(async () => {
    setError('')
    try {
      const [me, res] = await Promise.all([api('GET', '/me'), fetch('/api/site', { cache: 'no-store' })])
      if (!res.ok) throw new Error('O site não respondeu. Tente de novo em instantes.')
      const site = await res.json()
      setPublished(site)
      setDraft(site)
      setAccess(me)
    } catch (err) {
      setError(err.message)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  if (error) {
    return (
      <div className="adm adm-center">
        <p role="alert">{error}</p>
        <button className="adm-btn" onClick={load}>
          Tentar de novo
        </button>
      </div>
    )
  }
  if (!access) return <p className="adm adm-center">Abrindo o painel…</p>
  if (!access.email) return <Login access={access} onEnter={setAccess} />

  return (
    <Editor
      draft={draft}
      setDraft={setDraft}
      published={published}
      onPublished={(site) => {
        setPublished(site)
        setDraft(site)
        // A loja aberta nesta mesma página também passa a usar o conteúdo novo.
        if (window.__SITE__) window.__SITE__ = site
      }}
      onSignedOut={() => setAccess({ needsSetup: false })}
    />
  )
}
