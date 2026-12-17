import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useCart } from '../cart';
import { NAV } from '../data/content';
import { BagIcon, SearchIcon, UserIcon } from '../icons';
import Brand from './Brand';
import CartDrawer from './CartDrawer';

function Search({ id }) {
  return (
    <div className="shop-search">
      <label className="sr-only" htmlFor={id}>Хайх</label>
      <SearchIcon />
      <input className="field" id={id} type="search" placeholder="Бүтээгдэхүүн хайх…" />
    </div>
  );
}

// Same look as the first home page's nav: clear at the top, blurred once scrolled, full-screen menu on small screens.
export default function ShopHeader({ active }) {
  const cart = useRef(null);
  const count = useCart().reduce((n, l) => n + l.qty, 0);
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const wide = window.matchMedia('(min-width: 1041px)'); // the menu button is gone there
    const close = () => setMenuOpen(false);
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    wide.addEventListener('change', close);
    window.addEventListener('keydown', onKey);
    return () => {
      wide.removeEventListener('change', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const links = NAV.map((n) => (
    <Link key={n.label} to={n.to} aria-current={n.label === active ? 'true' : undefined} onClick={() => setMenuOpen(false)}>{n.label}</Link>
  ));

  return (
    <>
      <header className={'shop-header' + (scrolled ? ' scrolled' : '') + (menuOpen ? ' menu-open' : '')}>
        <Brand />
        <nav className="shop-nav" aria-label="Үндсэн цэс">{links}</nav>
        <div className="shop-tools">
          <Search id="shop-search" />
          <button className="icon-btn" type="button" aria-label="Миний бүртгэл"><UserIcon /></button>
          <button className="icon-btn" type="button" aria-label={`Сагс нээх, ${count} бүтээгдэхүүн`} onClick={() => cart.current.showModal()}>
            <BagIcon />
            {count > 0 && <span className="cart-count">{count}</span>}
          </button>
          <button
            className="shop-burger"
            type="button"
            aria-label={menuOpen ? 'Цэс хаах' : 'Цэс нээх'}
            aria-expanded={menuOpen}
            aria-controls="shop-menu"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <span></span><span></span><span></span>
          </button>
        </div>
      </header>
      {menuOpen && (
        <nav className="shop-menu" id="shop-menu" aria-label="Цэс" data-lenis-prevent>
          {links}
          <Search id="shop-menu-search" />
        </nav>
      )}
      <CartDrawer ref={cart} />
    </>
  );
}
