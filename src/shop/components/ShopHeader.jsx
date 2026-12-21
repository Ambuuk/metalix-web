import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../../auth/context';
import { useCart } from '../cart';
import { AI_EDIT, NAV, ORDER_OWN, ROUTES } from '../data/content';
import { BagIcon } from '../icons';
import AccountLink from './AccountLink';
import Brand from './Brand';
import CartDrawer from './CartDrawer';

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
    const wide = window.matchMedia('(min-width: 1241px)'); // the menu button is gone there
    const close = () => setMenuOpen(false);
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    wide.addEventListener('change', close);
    window.addEventListener('keydown', onKey);
    return () => {
      wide.removeEventListener('change', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  // The admin link exists only for admins (the role the backend returned at sign-in); the backend still checks it.
  const { user } = useAuth();
  const nav = user?.role === 'admin' ? [...NAV, { label: 'Админ', to: ROUTES.admin }] : NAV;
  const links = nav.map((n) => (
    <Link key={n.label} to={n.to} aria-current={n.label === active ? 'true' : undefined} onClick={() => setMenuOpen(false)}>{n.label}</Link>
  ));

  const button = (item, className) => (
    <Link
      className={`shop-btn shop-btn-outline head-btn ${className}`}
      to={item.to}
      aria-current={item.label === active ? 'true' : undefined}
      onClick={() => setMenuOpen(false)}
    >
      {item.label}
    </Link>
  );
  const buttons = <>{button(AI_EDIT, 'to-ai')}{button(ORDER_OWN, 'to-own')}</>;

  return (
    <>
      <header className={'shop-header' + (scrolled ? ' scrolled' : '') + (menuOpen ? ' menu-open' : '')}>
        <Brand />
        <nav className="shop-nav" aria-label="Үндсэн цэс">{links}</nav>
        <div className="shop-tools">
          {buttons}
          <AccountLink />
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
          {buttons}
        </nav>
      )}
      <CartDrawer ref={cart} />
    </>
  );
}
