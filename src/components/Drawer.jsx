import { useEffect, useRef } from 'react'

// Painel lateral usado pelo menu e pela sacola. O <dialog> nativo já cuida de
// prender o foco, fechar no Esc e bloquear o conteúdo de trás.
export default function Drawer({ open, onClose, side = 'right', label, children }) {
  const ref = useRef(null)

  useEffect(() => {
    const dialog = ref.current
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className={`drawer drawer-${side}`}
      aria-label={label}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="drawer-body">{children}</div>
    </dialog>
  )
}
