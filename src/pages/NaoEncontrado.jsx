import { Link } from 'react-router-dom'
import { useTitle } from '../lib/useTitle'

export default function NaoEncontrado() {
  useTitle('Página não encontrada')

  return (
    <div className="page-top empty">
      <h1>Não encontramos esta página</h1>
      <p>A peça pode ter saído da coleção.</p>
      <Link to="/catalogo/todos" className="btn">
        Ver coleção
      </Link>
    </div>
  )
}
