import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { categoryPath, useSite } from '../lib/site'
import CloseIcon from './CloseIcon'
import Drawer from './Drawer'

export default function Header() {
  const { count, setIsOpen } = useCart()
  const { hero, categories } = useSite()
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const overPhoto = pathname === '/' && !scrolled
  const closeMenu = () => setMenuOpen(false)

  const className = [
    'header',
    scrolled && 'is-scrolled',
    overPhoto && 'is-over-photo',
    overPhoto && hero.tone === 'light' && 'is-light',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <>
      <header className={className}>
        <button className="icon-btn" onClick={() => setMenuOpen(true)} aria-label="Abrir menu">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M2 8h20M2 16h20" />
          </svg>
        </button>

        <Link to="/" className="logo">
          BELIEZE
        </Link>

        <div className="header-actions">
          <Link to="/buscar" className="header-search">
            Buscar
          </Link>
          <button className="text-btn" onClick={() => setIsOpen(true)}>
            Sacola [{count}]
          </button>
        </div>
      </header>

      <Drawer open={menuOpen} onClose={closeMenu} side="left" label="Menu">
        <div className="drawer-head">
          <button className="icon-btn" onClick={closeMenu} aria-label="Fechar menu">
            <CloseIcon />
          </button>
        </div>
        <nav className="menu">
          <NavLink to="/catalogo/todos" onClick={closeMenu}>
            Ver tudo
          </NavLink>
          {categories.map((c) => (
            <NavLink key={c.id} to={categoryPath(c.id)} onClick={closeMenu}>
              {c.name}
            </NavLink>
          ))}
          <NavLink
            to="/buscar"
            onClick={closeMenu}
            className={({ isActive }) => (isActive ? 'menu-secondary active' : 'menu-secondary')}
          >
            Buscar
          </NavLink>
          <NavLink to="/carrinho" onClick={closeMenu}>
            Sacola [{count}]
          </NavLink>
        </nav>
      </Drawer>
    </>
  )
}
