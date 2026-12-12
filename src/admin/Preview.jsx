import { useEffect, useRef, useState } from 'react'

const SCREENS = {
  phone: { label: 'Celular', width: 390, height: 780 },
  computer: { label: 'Computador', width: 1280, height: 760 },
}

// Mostra a loja de verdade dentro de um quadro, com o rascunho no lugar do conteúdo publicado.
export default function Preview({ site, path, section }) {
  const [screen, setScreen] = useState('phone')
  const [ready, setReady] = useState(false)
  const [scale, setScale] = useState(0)
  const frame = useRef(null)
  const stage = useRef(null)
  const { width, height } = SCREENS[screen]

  const send = (message) => frame.current.contentWindow.postMessage(message, window.location.origin)

  useEffect(() => {
    const onMessage = (event) => {
      if (event.source === frame.current?.contentWindow && event.data?.type === 'belieze:pronto') setReady(true)
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  useEffect(() => {
    if (ready) send({ type: 'belieze:rascunho', site })
  }, [ready, site])

  useEffect(() => {
    if (ready) send({ type: 'belieze:mostrar', path, section })
  }, [ready, path, section, screen])

  useEffect(() => {
    const fit = () => {
      const { clientWidth, clientHeight } = stage.current
      setScale(Math.min(1, clientWidth / width, clientHeight / height))
    }
    const observer = new ResizeObserver(fit)
    observer.observe(stage.current)
    fit()
    return () => observer.disconnect()
  }, [width, height])

  return (
    <div className="adm-preview">
      <div className="adm-screens" role="group" aria-label="Ver como fica em">
        {Object.entries(SCREENS).map(([id, { label }]) => (
          <button key={id} aria-pressed={screen === id} onClick={() => setScreen(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="adm-stage" ref={stage}>
        <div style={{ width: width * scale, height: height * scale }}>
          <iframe ref={frame} src="/?previa=1" title="Como o site vai ficar" style={{ width, height, transform: `scale(${scale})` }} />
        </div>
      </div>
    </div>
  )
}
