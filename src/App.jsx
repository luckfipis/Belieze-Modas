import { lazy, Suspense, useEffect } from 'react'
import { Routes, Route, useLocation, useNavigationType } from 'react-router-dom'
import Header from './components/Header'
import Footer from './components/Footer'
import CartDrawer from './components/CartDrawer'
import Home from './pages/Home'
import Catalogo from './pages/Catalogo'
import Oferta from './pages/Oferta'
import Produto from './pages/Produto'
import Buscar from './pages/Buscar'
import Carrinho from './pages/Carrinho'
import Finalizar from './pages/Finalizar'
import Pedido from './pages/Pedido'
import Privacidade from './pages/Privacidade'
import NaoEncontrado from './pages/NaoEncontrado'
import { CartProvider } from './context/CartContext'
import { SiteProvider } from './lib/site'

// O painel só é baixado por quem abre o painel.
const Admin = lazy(() => import('./admin/Admin'))

// Página nova começa no topo; no "voltar", o navegador restaura a posição.
function ScrollToTop() {
  const { pathname } = useLocation()
  const type = useNavigationType()

  useEffect(() => {
    if (type !== 'POP') window.scrollTo(0, 0)
  }, [pathname, type])

  return null
}

export default function App() {
  const { pathname } = useLocation()

  if (/^\/admin\/?$/i.test(pathname)) {
    return (
      <Suspense fallback={null}>
        <Admin />
      </Suspense>
    )
  }

  return (
    <SiteProvider>
      <CartProvider>
        <ScrollToTop />
        <Header />
        <main>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/catalogo/:categoria" element={<Catalogo />} />
            <Route path="/oferta/:id" element={<Oferta />} />
            <Route path="/produto/:id" element={<Produto />} />
            <Route path="/buscar" element={<Buscar />} />
            <Route path="/carrinho" element={<Carrinho />} />
            <Route path="/finalizar" element={<Finalizar />} />
            <Route path="/pedido/:token" element={<Pedido />} />
            <Route path="/privacidade" element={<Privacidade />} />
            <Route path="*" element={<NaoEncontrado />} />
          </Routes>
        </main>
        <Footer />
        <CartDrawer />
      </CartProvider>
    </SiteProvider>
  )
}
